// Throwaway sample data, shaped like the planned tables. Everyone here is made up.
// Dates live only in events. Trees, siblings, founders and widowhood are worked out, never stored.
// Agreed changes: Person.birthOrder?, Media.event?, and no 'current' marriage status.
const DB = { family: {}, person: {}, marriage: {}, parentChild: [], event: [], place: {}, media: {}, mediaPerson: [], story: {}, storyPerson: [], source: [], familyMember: [], user: { u1: { id: 'u1', name: 'Nisha Mehra', email: 'nisha@example.com' } } };

for (const [id, name, state, country, latitude, longitude] of [
  ['lahore', 'Lahore', 'Punjab', 'Pakistan', 31.55, 74.34], ['amritsar', 'Amritsar', 'Punjab', 'India', 31.63, 74.87], ['jalandhar', 'Jalandhar', 'Punjab', 'India', 31.33, 75.58], ['multan', 'Multan', 'Punjab', 'Pakistan', 30.16, 71.52],
  ['delhi', 'Delhi', '', 'India', 28.61, 77.21], ['karolbagh', 'Karol Bagh', 'Delhi', 'India', 28.65, 77.19], ['agra', 'Agra', 'Uttar Pradesh', 'India', 27.18, 78.01], ['lucknow', 'Lucknow', 'Uttar Pradesh', 'India', 26.85, 80.95], ['bombay', 'Bombay', 'Maharashtra', 'India', 19.08, 72.88], ['pune', 'Pune', 'Maharashtra', 'India', 18.52, 73.86],
  ['shimla', 'Shimla', 'Himachal Pradesh', 'India', 31.1, 77.17], ['roorkee', 'Roorkee', 'Uttarakhand', 'India', 29.85, 77.89], ['dubai', 'Dubai', '', 'UAE', 25.2, 55.27], ['jaipur', 'Jaipur', 'Rajasthan', 'India', 26.91, 75.79], ['ahmedabad', 'Ahmedabad', 'Gujarat', 'India', 23.02, 72.57],
  ['mysore', 'Mysore', 'Karnataka', 'India', 12.3, 76.64], ['bangalore', 'Bangalore', 'Karnataka', 'India', 12.97, 77.59], ['madras', 'Madras', 'Tamil Nadu', 'India', 13.08, 80.27], ['calicut', 'Calicut', 'Kerala', 'India', 11.26, 75.78], ['kochi', 'Kochi', 'Kerala', 'India', 9.93, 76.27], ['kottayam', 'Kottayam', 'Kerala', 'India', 9.59, 76.52],
  ['calcutta', 'Calcutta', 'West Bengal', 'India', 22.57, 88.36], ['barisal', 'Barisal', '', 'Bangladesh', 22.7, 90.35], ['rameswaram', 'Rameswaram', 'Tamil Nadu', 'India', 9.29, 79.31], ['almora', 'Almora', 'Uttarakhand', 'India', 29.6, 79.66], ['nainital', 'Nainital', 'Uttarakhand', 'India', 29.38, 79.46]]) DB.place[id] = { id, name, state, country, latitude, longitude };

const family = (id, surname, o = {}) => DB.family[id] = { id, surname, ...o };
family('khanna', 'Khanna', { ancestralPlace: 'multan', origin: 'Wool traders who sold shawls along the Multan road.', story: 'The Khannas counted everything. The household account books run from 1931 to 1988 without a missing week, and birthdays are entered beside the price of flour.' });
family('mehra', 'Mehra', { ancestralPlace: 'lahore', origin: 'Cloth merchants from the old walled city.', story: 'The family came to Delhi in 1947 with two trunks and a ledger. The shop in Karol Bagh opened four years later, and three generations learned to count behind its counter.' });
family('rao', 'Rao', { ancestralPlace: 'mysore', origin: 'Coconut growers and schoolteachers.', story: 'Every Rao child was given a tree in the grove behind the house, and was expected to know which one was theirs.' });
family('thomas', 'Thomas', { ancestralPlace: 'kottayam', origin: 'Rubber planters from the hills above Kottayam.', story: 'The Thomas kitchen table seats sixteen. Mathew built it from one jackfruit tree, inside the house, and it has never fitted through the door.' });
family('dutta', 'Dutta', { ancestralPlace: 'barisal', origin: 'Boat builders on the Barisal rivers, later printers in Calcutta.', story: 'The Duttas moved from boats to books in one generation. Haripada said the two trades were the same: keep the water out, and keep it straight.' });
family('bhatt', 'Bhatt', { ancestralPlace: 'almora', origin: 'Schoolmasters and apple growers below the snow line.', story: 'The Bhatts wrote to each other even when they lived in the same house. The letters fill four trunks, and most of them are about apples.' });
for (const s of ['Pant', 'Kapoor', 'Sethi', 'Bhatia', 'Anand', 'Chopra', 'Qureshi', 'Joshi', 'Iyer', 'Nair', 'Menon', 'Suri', 'Malik', 'Kurian', 'Varghese', 'Sen', 'Ghosh', 'Bose']) family(s.toLowerCase(), s);

const person = (id, name, homeFamily, gender, lifeStatus, o = {}) => DB.person[id] = { id, name, birthName: `${name} ${DB.family[homeFamily].surname}`, homeFamily, gender: { m: 'male', f: 'female' }[gender], lifeStatus: { l: 'living', d: 'deceased', u: 'unknown' }[lifeStatus], ...o };
const event = (type, id, eventType, startDate, datePrecision, place, title, description, endDate) => { const e = { id: 'e' + DB.event.length, belongsTo: { type, id }, type: eventType, startDate, datePrecision, place, title, description, endDate }; DB.event.push(e); return e.id; };
const PREC = { '~': 'approximate' };
// '~1912' approximate, '1912' year, '1912-03' month, '1912-03-08' exact
function when(s) { if (!s) return []; const a = s[0] === '~', d = a ? s.slice(1) : s; return [d, a ? 'approximate' : d.length === 4 ? 'year' : d.length === 7 ? 'month' : 'exact']; }
const born = (id, d, place) => event('Person', id, 'birth', ...when(d).concat(d ? [] : [undefined, undefined]), place);
const died = (id, d, place) => event('Person', id, 'death', ...when(d), place);
const did = (id, d, place, type, title, description, end) => event('Person', id, type, ...when(d), place, title, description, end);
const wed = (id, a, b, status, d, place, kids = []) => { DB.marriage[id] = { id, partner1: a, partner2: b, status }; if (d) event('Marriage', id, 'marriage', ...when(d), place); for (const k of kids) for (const q of [a, b]) if (q) DB.parentChild.push({ parent: q, child: k }); };
const media = (id, fam, type, caption, d, place, people, event) => { const [date, datePrecision] = when(d); DB.media[id] = { id, family: fam, type, fileKey: `media/${id}`, caption, date, datePrecision, place, event }; people.forEach(p => DB.mediaPerson.push({ media: id, person: p })); };
const story = (id, fam, author, title, text, people) => { DB.story[id] = { id, family: fam, author, title, text }; people.forEach(p => DB.storyPerson.push({ story: id, person: p })); };
const source = (recordType, recordId, certainty, description) => DB.source.push({ recordType, recordId, certainty, description });

/* Mehra */
person('harilal', 'Harilal', 'mehra', 'm', 'd', { nickname: 'Lalaji', knownForPlace: 'karolbagh', profilePhoto: 1, bio: 'A cloth merchant who could name a mill by rubbing its cotton between two fingers.' });
person('savitri', 'Savitri', 'kapoor', 'f', 'd', { currentName: 'Savitri Mehra', nickname: 'Biji', profilePhoto: 1, bio: 'Ran the house, the accounts and, by most reports, the shop.' });
person('dev', 'Dev', 'mehra', 'm', 'd', { knownForPlace: 'delhi', profilePhoto: 1, bio: 'A railway signal engineer who taught himself to repair radios from a manual with half its pages missing.' });
person('kamala', 'Kamala', 'sethi', 'f', 'd', { currentName: 'Kamala Mehra' });
person('nirmala', 'Nirmala', 'bhatia', 'f', 'l', { currentName: 'Nirmala Mehra', profilePhoto: 1, bio: 'Taught mathematics for thirty years. Former students still stop her in the market.' });
person('baldev', 'Baldev', 'mehra', 'm', 'l', { nickname: 'Billu', knownForPlace: 'karolbagh', profilePhoto: 1, bio: 'Kept the shop open through four decades and two floods.' });
person('usha', 'Usha', 'anand', 'f', 'u', { currentName: 'Usha Mehra' });
person('shanta', 'Shanta', 'mehra', 'f', 'd', { currentName: 'Shanta Khanna', knownForPlace: 'bombay', profilePhoto: 1, bio: 'The only one of the three children who remembered the garden in Lahore, though she was four when they left.' });
person('vikram', 'Vikram', 'mehra', 'm', 'l', { knownForPlace: 'pune', profilePhoto: 1, bio: 'An engineer who builds bridges and cannot pass one without stopping.' });
person('rekha', 'Rekha', 'mehra', 'f', 'l', { currentName: 'Rekha Chopra', profilePhoto: 1 });
person('sunil', 'Sunil', 'chopra', 'm', 'l', { profilePhoto: 1 });
person('dia', 'Dia', 'chopra', 'f', 'l', { profilePhoto: 1 });
person('rohit', 'Rohit', 'mehra', 'm', 'l', { profilePhoto: 1, knownForPlace: 'dubai' });
person('farah', 'Farah', 'qureshi', 'f', 'l', { profilePhoto: 1, bio: 'Carried her grandmother’s recipe book to Dubai in her hand luggage. She would not trust it to the hold.' });
person('sanjay', 'Sanjay', 'mehra', 'm', 'l');
person('meera', 'Meera', 'joshi', 'f', 'l', { currentName: 'Meera Mehra', profilePhoto: 1 });
person('aarav', 'Aarav', 'mehra', 'm', 'l', { profilePhoto: 1 });
person('nisha', 'Nisha', 'mehra', 'f', 'l', { nickname: 'Nishu', profilePhoto: 1, bio: 'A designer, and the reason this family has any recordings at all.' });
person('kabir', 'Kabir', 'mehra', 'm', 'l', { profilePhoto: 1 }); person('zoya', 'Zoya', 'mehra', 'f', 'l', { profilePhoto: 1 });
person('ishaan', 'Ishaan', 'mehra', 'm', 'l'); person('tara', 'Tara', 'mehra', 'f', 'l', { profilePhoto: 1 });
/* Khanna */
person('bishan', 'Bishan', 'khanna', 'm', 'd', { profilePhoto: 1, bio: 'Began the account books, and never let anyone else hold the pen.' });
person('vidya', 'Vidya', 'suri', 'f', 'd', { currentName: 'Vidya Khanna', profilePhoto: 1 });
person('kishore', 'Kishore', 'khanna', 'm', 'd', { profilePhoto: 1, knownForPlace: 'bombay', bio: 'Played the harmonium in eleven films. You can see his left hand in one of them.' });
person('leena', 'Leena', 'malik', 'f', 'u', { profilePhoto: 1 });
person('omprakash', 'Omprakash', 'khanna', 'm', 'd');
person('mohit', 'Mohit', 'khanna', 'm', 'l', { profilePhoto: 1 });
person('rajiv', 'Rajiv', 'khanna', 'm', 'l', { profilePhoto: 1 }); person('neelam', 'Neelam', 'khanna', 'f', 'l', { profilePhoto: 1, bio: 'Has scanned forty years of account books and is looking for the missing fifty-eighth.' });
person('tanvi', 'Tanvi', 'khanna', 'f', 'l', { profilePhoto: 1 });
/* Rao */
person('venkat', 'Venkat', 'rao', 'm', 'd', { knownForPlace: 'mysore', profilePhoto: 1, bio: 'Planted the coconut grove behind the house, and numbered every tree.' });
person('lakshmi', 'Lakshmi', 'iyer', 'f', 'd', { currentName: 'Lakshmi Rao', profilePhoto: 1, bio: 'A singer whose voice went further than she was allowed to.' });
person('raghav', 'Raghav', 'rao', 'm', 'd', { profilePhoto: 1, bio: 'A schoolteacher who wrote one line in his diary every night for fifty years.' });
person('padma', 'Padma', 'nair', 'f', 'l', { currentName: 'Padma Rao', nickname: 'Paddu', profilePhoto: 1 });
person('sarojini', 'Sarojini', 'rao', 'f', 'd', { currentName: 'Sarojini Thomas' });
person('anjali', 'Anjali', 'rao', 'f', 'l', { currentName: 'Anjali Mehra', nickname: 'Anju', knownForPlace: 'pune', profilePhoto: 1, bio: 'A physicist who left the laboratory to open an evening school. It began with nine children and one lamp.' });
person('suresh', 'Suresh', 'rao', 'm', 'l', { profilePhoto: 1 }); person('divya', 'Divya', 'menon', 'f', 'l', { profilePhoto: 1 });
person('geeta', 'Geeta', 'rao', 'f', 'l', { currentName: 'Geeta Khanna', knownForPlace: 'bombay', profilePhoto: 1, bio: 'Paints shop signs by hand, in four scripts.' });
person('latha', 'Latha', 'rao', 'f', 'l', { currentName: 'Latha Bhatt', nickname: 'Lallu', knownForPlace: 'almora', profilePhoto: 1, bio: 'Went to the mountains for a month in 1997 and stayed.' });
person('arjun', 'Arjun', 'rao', 'm', 'l', { profilePhoto: 1 }); person('maya', 'Maya', 'rao', 'f', 'l', { profilePhoto: 1 });
/* Thomas */
person('mathew', 'Mathew', 'thomas', 'm', 'd', { profilePhoto: 1, bio: 'A planter who preferred carpentry.' }); person('mariam', 'Mariam', 'kurian', 'f', 'd', { currentName: 'Mariam Thomas', nickname: 'Ammachi', profilePhoto: 1 });
person('joseph', 'Joseph', 'thomas', 'm', 'd', { profilePhoto: 1, bio: 'A doctor who took his fees in fish when the season was poor.' });
person('annamma', 'Annamma', 'thomas', 'f', 'l', { nickname: 'Ammu', profilePhoto: 1, bio: 'A nurse in three countries. She still writes to patients from each of them.' });
person('george', 'George', 'thomas', 'm', 'l', { profilePhoto: 1 }); person('susan', 'Susan', 'varghese', 'f', 'l', { currentName: 'Susan Thomas', profilePhoto: 1 });
person('leela', 'Leela', 'thomas', 'f', 'l', { profilePhoto: 1 }); person('paul', 'Paul', 'thomas', 'm', 'l', { profilePhoto: 1 });
person('reena', 'Reena', 'thomas', 'f', 'l', { profilePhoto: 1 }); person('philip', 'Philip', 'thomas', 'm', 'l', { knownForPlace: 'bangalore', profilePhoto: 1 });
person('tessa', 'Tessa', 'thomas', 'f', 'l', { profilePhoto: 1 }); person('noel', 'Noel', 'thomas', 'm', 'l', { profilePhoto: 1 });
/* Bhatt */
person('hariram', 'Hariram', 'bhatt', 'm', 'd', { profilePhoto: 1, bio: 'Ran a school of eleven boys and one determined girl.' }); person('parvati', 'Parvati', 'pant', 'f', 'd', { currentName: 'Parvati Bhatt' });
person('narayan', 'Narayan', 'bhatt', 'm', 'd', { profilePhoto: 1, bio: 'Grew apples, and named each new kind after a student.' }); person('devaki', 'Devaki', 'pant', 'f', 'l', { currentName: 'Devaki Bhatt', profilePhoto: 1 });
person('gopal', 'Gopal', 'bhatt', 'm', 'l', { profilePhoto: 1, bio: 'Teaches in the school his grandfather started.' }); person('kusum', 'Kusum', 'bhatt', 'f', 'l', { profilePhoto: 1 });
person('hem', 'Hem', 'bhatt', 'm', 'l', { profilePhoto: 1 }); person('uma', 'Uma', 'bhatt', 'f', 'l', { profilePhoto: 1 });
/* Dutta */
person('tarini', 'Tarini', 'dutta', 'm', 'd', { bio: 'Built river boats in Barisal. Only his name and one drawing survive.' });
person('haripada', 'Haripada', 'dutta', 'm', 'd', { knownForPlace: 'calcutta', profilePhoto: 1, bio: 'Moved to Calcutta at nineteen and started a printing press in a rented stable.' });
person('mithu', 'Mithu', 'dutta', '', 'u'); person('sarala', 'Sarala', 'sen', 'f', 'd', { currentName: 'Sarala Dutta', profilePhoto: 1 });
person('nikhil', 'Nikhil', 'dutta', 'm', 'l', { profilePhoto: 1 }); person('bani', 'Bani', 'ghosh', 'f', 'l', { currentName: 'Bani Dutta', profilePhoto: 1 });
person('ira', 'Ira', 'dutta', 'f', 'l', { knownForPlace: 'bangalore', profilePhoto: 1, bio: 'An editor. She met Philip while cutting his travel article by half.' });
person('anik', 'Anik', 'dutta', 'm', 'l', { profilePhoto: 1 }); person('trisha', 'Trisha', 'bose', 'f', 'l', { profilePhoto: 1 }); person('rumi', 'Rumi', 'dutta', 'f', 'l', { profilePhoto: 1 });

for (const [id, d, place] of [['harilal', '~1912', 'lahore'], ['savitri', '1917', 'amritsar'], ['dev', '1936-08-19', 'lahore'], ['kamala', '1939', 'jalandhar'], ['nirmala', '1945-01-26', 'agra'], ['baldev', '~1939', 'lahore'], ['shanta', '1943-04', 'lahore'],
  ['vikram', '1962-10-02', 'delhi'], ['rekha', '1965-05-11', 'delhi'], ['sunil', '1961', 'shimla'], ['dia', '1996', 'shimla'], ['rohit', '1974-12-08', 'delhi'], ['farah', '1977', 'lucknow'], ['sanjay', '1972', 'delhi'], ['meera', '~1975', 'jaipur'], ['aarav', '1991-07-30', 'delhi'], ['nisha', '1994-02-14', 'delhi'], ['kabir', '2006', 'dubai'], ['zoya', '2010', 'dubai'], ['ishaan', '2003', 'delhi'], ['tara', '2007', 'delhi'],
  ['bishan', '1908', 'multan'], ['vidya', '~1914', 'multan'], ['kishore', '1935', 'multan'], ['leena', '1944', 'bombay'], ['omprakash', '~1938', 'multan'], ['mohit', '1971', 'bombay'], ['rajiv', '1966', 'bombay'], ['neelam', '1970-09', 'bombay'],
  ['venkat', '~1915', 'mysore'], ['lakshmi', '1920', 'madras'], ['raghav', '1940', 'mysore'], ['padma', '1943', 'calicut'], ['sarojini', '~1946', 'mysore'], ['anjali', '1964-06-03', 'mysore'], ['suresh', '1967', 'mysore'], ['divya', '1970', 'kochi'], ['geeta', '1971-03', 'mysore'], ['latha', '1974', 'mysore'], ['tanvi', '1999', 'bombay'], ['hariram', '~1905', 'almora'], ['narayan', '1938', 'almora'], ['devaki', '1944', 'nainital'], ['gopal', '1970', 'almora'], ['kusum', '1973', 'almora'], ['hem', '2001', 'almora'], ['uma', '2004', 'almora'], ['arjun', '1997', 'madras'], ['maya', '2001', 'madras'],
  ['mathew', '1910', 'kottayam'], ['mariam', '1918', 'kottayam'], ['joseph', '1941', 'kottayam'], ['annamma', '1944', 'kottayam'], ['george', '1948', 'kottayam'], ['susan', '1952', 'kochi'], ['leela', '1968', 'kottayam'], ['paul', '1971', 'kottayam'], ['reena', '1975', 'kottayam'], ['philip', '1978', 'kottayam'], ['tessa', '2008', 'bangalore'], ['noel', '2012', 'bangalore'],
  ['tarini', '~1888', 'barisal'], ['haripada', '1918', 'barisal'], ['sarala', '1925', 'calcutta'], ['nikhil', '1949', 'calcutta'], ['bani', '1953', 'calcutta'], ['ira', '1980-11-21', 'calcutta'], ['anik', '1984', 'calcutta'], ['trisha', '1986', 'calcutta'], ['rumi', '2015', 'calcutta']]) born(id, d, place);
for (const [id, d, place] of [['harilal', '1984-01-17', 'delhi'], ['savitri', '1999', 'delhi'], ['dev', '2011-03', 'delhi'], ['kamala', '1968', 'delhi'], ['shanta', '2015', 'bombay'], ['bishan', '1979', 'bombay'], ['vidya', '1991', 'bombay'], ['kishore', '2009', 'bombay'], ['venkat', '1979', 'mysore'], ['lakshmi', '2004', 'mysore'], ['raghav', '2018-11-05', 'mysore'], ['mathew', '1986', 'kottayam'], ['mariam', '2002', 'kottayam'], ['joseph', '2010', 'kottayam'], ['tarini', '~1950', 'barisal'], ['haripada', '1994', 'calcutta'], ['sarala', '2008', 'calcutta']]) died(id, d, place);

wed('w1', 'harilal', 'savitri', 'current', '~1934', 'amritsar', ['dev', 'baldev', 'shanta']);
wed('w2', 'dev', 'kamala', 'current', '1960-11', 'jalandhar', ['vikram', 'rekha']);
wed('w3', 'dev', 'nirmala', 'current', '1971', 'agra', ['rohit']);
wed('w4', 'baldev', 'usha', 'unknown', '~1969', 'delhi', ['sanjay']);
wed('w5', 'omprakash', 'shanta', 'current', '1964', 'delhi', ['rajiv', 'neelam']);
wed('w6', 'vikram', 'anjali', 'current', '1988-02-12', 'mysore', ['aarav', 'nisha']);
wed('w7', 'sunil', 'rekha', 'current', '1990', 'shimla', ['dia']);
wed('w8', 'rohit', 'farah', 'current', '2003-01', 'lucknow', ['kabir', 'zoya']);
wed('w9', 'sanjay', 'meera', 'current', '2000', 'jaipur', ['ishaan', 'tara']);
wed('w10', 'bishan', 'vidya', 'current', '1932', 'multan', ['kishore', 'omprakash']);
wed('w11', 'kishore', 'leena', 'divorced', '1968', 'bombay', ['mohit']);
event('Marriage', 'w11', 'divorce', '1981', 'year', 'bombay');
wed('w12', 'venkat', 'lakshmi', 'current', '1938', 'madras', ['raghav', 'sarojini']);
wed('w13', 'raghav', 'padma', 'current', '1962', 'calicut', ['anjali', 'suresh', 'geeta', 'latha']);
wed('w14', 'suresh', 'divya', 'current', '1995', 'kochi', ['arjun', 'maya']);
wed('w15', 'joseph', 'sarojini', 'current', '1966', 'mysore', ['leela', 'paul']);
wed('w16', 'mathew', 'mariam', 'current', '1939', 'kottayam', ['joseph', 'annamma', 'george']);
wed('w17', 'george', 'susan', 'current', '1973', 'kochi', ['reena', 'philip']);
wed('w18', 'philip', 'ira', 'current', '2005-12-27', 'calcutta', ['tessa', 'noel']);
wed('w19', 'tarini', undefined, 'unknown', undefined, undefined, ['haripada', 'mithu']);
wed('w20', 'haripada', 'sarala', 'current', '1946', 'calcutta', ['nikhil']);
wed('w21', 'nikhil', 'bani', 'current', '1977', 'calcutta', ['ira', 'anik']);
wed('w22', 'anik', 'trisha', 'current', '2012', 'calcutta', ['rumi']);

wed('w23', 'mohit', 'geeta', 'current', '1996-05', 'bombay', ['tanvi']);
wed('w24', 'gopal', 'latha', 'current', '1998', 'almora', ['hem', 'uma']);
wed('w25', 'hariram', 'parvati', 'current', '~1930', 'almora', ['narayan']);
wed('w26', 'narayan', 'devaki', 'current', '1966', 'nainital', ['gopal', 'kusum']);
died('hariram', '1971', 'almora'); died('narayan', '2012', 'almora');
DB.person.haripada.birthOrder = 1; DB.person.mithu.birthOrder = 2; // no birth date for Mithu, so the order is recorded instead
DB.person.nisha.linkedUser = 'u1';

event('Family', 'bhatt', 'school', '1931', 'year', 'almora', 'Hariram opened the school');
event('Family', 'bhatt', 'orchard', '1964', 'year', 'almora', 'Planted the apple orchard');
event('Family', 'mehra', 'home', '1998', 'year', 'pune', 'Vikram took the family to Pune');
event('Family', 'rao', 'grove', '1950', 'year', 'mysore', 'Planted the coconut grove');
event('Family', 'khanna', 'books', '1931', 'year', 'multan', 'Bishan began the account books');
event('Family', 'dutta', 'flood', '1919', 'approximate', 'barisal', 'The great flood took the boat yard');
event('Family', 'thomas', 'house', '1994', 'year', 'kottayam', 'Bought the old house back');
event('Family', 'mehra', 'move', '1947-09', 'month', 'delhi', 'Left Lahore for Delhi');
event('Family', 'mehra', 'shop', '1951', 'year', 'karolbagh', 'Opened Mehra Cloth House');
event('Family', 'khanna', 'move', '1948', 'year', 'bombay', 'Moved from Multan to Bombay');
event('Family', 'rao', 'home', '1972', 'year', 'mysore', 'Finished the family house');
event('Family', 'thomas', 'home', '1938', 'year', 'kottayam', 'Mathew built the table');
event('Family', 'dutta', 'press', '1940', 'approximate', 'calcutta', 'Dutta Press printed its first book');
did('harilal', '1947-09', 'delhi', 'move', 'Left Lahore for Delhi', 'With Savitri and three small children.'); did('harilal', '1951', 'karolbagh', 'work', 'Opened a cloth shop');
did('savitri', '1962', 'rameswaram', 'journey', 'Went on a pilgrimage by train'); did('dev', '1957', 'delhi', 'work', 'Joined the railways', 'As a signal engineer.', '1994');
did('nirmala', '1978', 'delhi', 'work', 'Began teaching mathematics'); did('baldev', '1968', 'karolbagh', 'work', 'Took over the shop'); did('shanta', '1965', 'bombay', 'move', 'Moved to Bombay');
did('vikram', '1984', 'roorkee', 'study', 'Finished his engineering degree'); did('vikram', '1998', 'pune', 'move', 'Moved to Pune with the family');
did('anjali', '1986', 'bangalore', 'study', 'Finished her physics degree', 'First in her year.'); did('anjali', '1998', 'pune', 'move', 'Moved to Pune with the family'); did('anjali', '2009-07', 'pune', 'work', 'Opened an evening school');
did('rohit', '1999', 'dubai', 'work', 'Moved to Dubai for work', '', '2012'); did('nisha', '2016', 'ahmedabad', 'study', 'Finished her design degree'); did('aarav', '2013', 'bangalore', 'work', 'Started his first job');
did('kishore', '1959', 'bombay', 'work', 'Played on his first film score'); did('venkat', '1950', 'mysore', 'home', 'Planted the coconut grove'); did('lakshmi', '1941', 'madras', 'music', 'Sang on the radio');
did('raghav', '1972', 'mysore', 'home', 'Finished building the house'); did('suresh', '1996', 'madras', 'move', 'Moved to Madras with Divya'); did('joseph', '1965', 'kottayam', 'work', 'Opened his clinic'); did('annamma', '1969', undefined, 'work', 'Left to nurse in Kuwait');
did('haripada', '1937', 'calcutta', 'move', 'Moved to Calcutta'); did('haripada', '~1940', 'calcutta', 'work', 'Started a printing press'); did('ira', '2003', 'bangalore', 'work', 'Joined a travel magazine');

const ev1 = (type, id, t) => DB.event.find(e => e.belongsTo.type === type && e.belongsTo.id === id && e.type === t)?.id;
media('p1', 'mehra', 'photo', 'Harilal and Savitri outside the shop, the week it opened', '1951', 'karolbagh', ['harilal', 'savitri'], ev1('Person', 'harilal', 'work'));
media('p2', 'mehra', 'document', 'A train ticket from the journey out of Lahore', '1947-09', 'lahore', ['harilal']);
media('p3', 'mehra', 'photo', 'Vikram and Anjali’s wedding', '1988-02-12', 'mysore', ['vikram', 'anjali'], ev1('Marriage', 'w6', 'marriage'));
media('p4', 'mehra', 'photo', 'The first summer in Pune', '1998', 'pune', ['vikram', 'anjali', 'aarav', 'nisha']);
media('p5', 'rao', 'audio', 'Padma tells the story of the well', '2011', 'mysore', ['padma', 'nisha']);
media('p6', 'mehra', 'photo', 'Dev with Rohit and Nirmala', '~1980', 'delhi', ['dev', 'rohit', 'nirmala']);
media('p7', 'mehra', 'video', 'Rohit and Farah leaving for the airport', '2003', 'lucknow', ['rohit', 'farah']);
media('p8', 'rao', 'photo', 'Raghav and Padma on the new veranda', '1972', 'mysore', ['raghav', 'padma'], ev1('Person', 'raghav', 'home'));
media('p9', 'rao', 'document', 'A page from Raghav’s diary', '1964-06', 'mysore', ['raghav', 'anjali']);
media('p10', 'khanna', 'document', 'Account book, first page', '1931', 'multan', ['bishan']);
media('p11', 'khanna', 'photo', 'Shanta with Rajiv and Neelam', '1973', 'bombay', ['shanta', 'rajiv', 'neelam']);
media('p12', 'thomas', 'photo', 'Sunday lunch at the long table', '1983', 'kottayam', ['mathew', 'mariam', 'george', 'susan']);
media('p13', 'dutta', 'document', 'Tarini’s drawing of a river boat', undefined, 'barisal', ['tarini']);
media('p14', 'dutta', 'photo', 'Ira and Philip', '2005-12', 'calcutta', ['ira', 'philip'], ev1('Marriage', 'w18', 'marriage'));
media('p15', 'rao', 'audio', 'Lakshmi singing at home', '~1960', 'mysore', ['lakshmi']);

story('s1', 'mehra', 'Nisha Mehra', 'The biscuit tin', 'He kept every train ticket from the journey out of Lahore in a biscuit tin. The tin is still in the family, and so are the tickets. Nobody is allowed to put biscuits in it.', ['harilal', 'savitri']);
story('s2', 'mehra', 'Nisha Mehra', 'The last copy', 'They both reached for the last library copy of the same physics book. She got the book. He got her address, so that he could borrow it next.', ['vikram', 'anjali']);
story('s3', 'rao', 'Suresh Rao', 'Learning to swim', 'Anjali learned to swim in the temple tank at six, because her brother said she could not. She later taught both her children in the same week.', ['anjali', 'suresh']);
story('s4', 'rao', 'Suresh Rao', 'One line a night', 'Most of the lines in the diary are about the weather. A few are not. The entry for 3 June 1964 says only: “A girl. Rain at last.”', ['raghav', 'anjali']);
story('s5', 'rao', 'Nisha Mehra', 'The house with the radio', 'Lakshmi sang on the radio twice in 1941. The whole street stood outside the one house that owned a set. Her father told the neighbours it was a different Lakshmi.', ['lakshmi']);
story('s6', 'mehra', 'Rohit Mehra', 'Half a manual', 'Neighbours brought him radios from three streets away. When a repair fell in the missing half of the manual, he would listen to the set for an hour, then guess.', ['dev']);
story('s7', 'khanna', 'Neelam Khanna', 'The missing book', 'The book for 1958 is not on the shelf. Shanta always smiled when anyone asked about it, and nobody ever learned why.', ['shanta', 'bishan']);
story('s8', 'thomas', 'Philip Thomas', 'A table for sixteen', 'It has never fitted through the door. When the house was sold, the table was sold with it. When the house was bought back, so was the table.', ['mathew', 'mariam']);
story('s9', 'dutta', 'Ira Dutta', 'The stable press', 'The first book smelled of horses. Haripada offered a refund. Nobody took it.', ['haripada']);

media('p16', 'rao', 'photo', 'The three sisters, the summer before Anjali’s wedding', '1987', 'mysore', ['anjali', 'geeta', 'latha']);
media('p17', 'bhatt', 'document', 'A letter from Narayan to Devaki, sent from the next room', '1967', 'almora', ['narayan', 'devaki']);
story('s10', 'bhatt', 'Latha Bhatt', 'Letters next door', 'Narayan posted letters to his wife from the next room. The postman walked them down the hill, stamped them, and walked them back up.', ['narayan', 'devaki']);
story('s11', 'rao', 'Latha Bhatt', 'Three trains', 'Each of us left Mysore by a different train. Our mother kept the platform tickets, all three, pressed in the same book.', ['latha', 'anjali', 'geeta', 'padma']);
const evOf = (type, id, t) => DB.event.find(e => e.belongsTo.type === type && e.belongsTo.id === id && e.type === t)?.id;
source('Event', evOf('Person', 'harilal', 'birth'), 'unsure', 'Worked out from his age on a 1951 shop licence.');
source('Event', evOf('Person', 'harilal', 'move'), 'certain', 'Dated train tickets, kept by the family.');
source('Event', evOf('Person', 'baldev', 'birth'), 'likely', 'Remembered by Baldev’s mother.');
source('Event', evOf('Marriage', 'w1', 'marriage'), 'likely', 'Savitri said she was seventeen.');
source('Event', evOf('Marriage', 'w6', 'marriage'), 'certain', 'Marriage certificate.');
source('Event', evOf('Person', 'anjali', 'birth'), 'certain', 'Raghav’s diary, 3 June 1964.');
source('Event', evOf('Person', 'sarojini', 'birth'), 'unsure', 'Counted back from a school photograph.');
source('Event', evOf('Person', 'tarini', 'birth'), 'unsure', 'A guess, from the age of his son.');
source('Event', evOf('Person', 'lakshmi', 'music'), 'likely', 'Told by Padma. No recording has been found.');

for (const [email, fam] of [['nisha@example.com', 'mehra'], ['rohit@example.com', 'mehra'], ['neelam@example.com', 'khanna'], ['suresh@example.com', 'rao'], ['philip@example.com', 'thomas'], ['latha@example.com', 'bhatt'], ['ira@example.com', 'dutta']]) DB.familyMember.push({ email, family: fam, role: 'owner' });

for (const p of Object.values(DB.person)) { p.createdBy = 'u1'; p.updatedAt = '2026-11-' + String(3 + p.name.length * 2).padStart(2, '0'); }
