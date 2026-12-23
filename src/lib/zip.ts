// Writes a ZIP file piece by piece, so the photos never have to be in memory together. Nothing is compressed: photos already are.
import { crc32 } from "node:zlib";

const LIMIT = 0xffffffff; // the plain ZIP format stops at 4 GB

export class Zip {
  private index: Buffer[] = [];
  private at = 0;
  private when: [number, number];

  constructor(now = new Date()) {
    this.when = [
      (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1),
      ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate(),
    ];
  }

  // Leaves room for the notes and the index at the end
  fits(size: number) {
    return this.at + size < LIMIT - 64 * 1024 * 1024;
  }

  file(name: string, data: Uint8Array) {
    const path = Buffer.from(name);
    const about = Buffer.alloc(26);
    about.writeUInt16LE(20, 0); // version needed
    about.writeUInt16LE(0x0800, 2); // names are UTF-8
    about.writeUInt16LE(this.when[0], 6);
    about.writeUInt16LE(this.when[1], 8);
    about.writeUInt32LE(crc32(data), 10);
    about.writeUInt32LE(data.length, 14);
    about.writeUInt32LE(data.length, 18);
    about.writeUInt16LE(path.length, 22);
    const offset = Buffer.alloc(14);
    offset.writeUInt32LE(this.at, 10);
    this.index.push(Buffer.concat([Buffer.from("PK\x01\x02\x14\x00"), about, offset, path]));
    this.at += 30 + path.length + data.length;
    return Buffer.concat([Buffer.from("PK\x03\x04"), about, path, data]);
  }

  end() {
    const index = Buffer.concat(this.index);
    const end = Buffer.alloc(22);
    end.write("PK\x05\x06", "latin1");
    end.writeUInt16LE(this.index.length, 8);
    end.writeUInt16LE(this.index.length, 10);
    end.writeUInt32LE(index.length, 12);
    end.writeUInt32LE(this.at, 16);
    return Buffer.concat([index, end]);
  }
}
