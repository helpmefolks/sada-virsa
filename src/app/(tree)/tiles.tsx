import { Icon, type IconName } from "./icons";

export type Tile = { icon: IconName; label: string; act: () => void };

// What can be done here, as large buttons with a picture and words
export const Tiles = ({ tiles }: { tiles: Tile[] }) => (
  <div className={tiles.length === 1 ? "tiles one" : "tiles"}>
    {tiles.map(({ icon, label, act }) => (
      <button key={label} type="button" onClick={act}>
        <Icon name={icon} />
        <span>{label}</span>
      </button>
    ))}
  </div>
);
