// Kétnyelvű felület (magyar / angol).
// A forrásnyelv a magyar: a komponensek magyar szöveget írnak ki, angol módban pedig egy fordítóréteg
// a megjelenítéskor kicseréli a felületi szövegeket (szövegcsomópontok, placeholder, title, aria-label, alt)
// az alábbi szótár és minták alapján. A felhasználók saját szövegei (jegyzetek, könyvcímek, beviteli
// mezők tartalma) érintetlenek maradnak: a data-no-translate jelölésű részekhez nem nyúl.
// A tagok saját szövegeit (jegyzet, idézet, üzenet) a <Translated> komponens fordítja gépi fordítással.

export type Lang = 'hu' | 'en'
const KEY = 'ui-lang'

export function getLang(): Lang {
  try {
    const v = localStorage.getItem(KEY)
    if (v === 'hu' || v === 'en') return v
  } catch { /* privát mód */ }
  return 'hu' // magyar közösségi oldal: alapból magyar, angolra a fejléc kapcsolójával lehet váltani
}
export function setLang(l: Lang) {
  try { localStorage.setItem(KEY, l) } catch { /* ok */ }
  location.reload() // a teljes felület újrarajzolása a legbiztosabb váltás
}

const EN: Record<string, string> = {
  // fejléc, menü
  '📚 Könyvespolc': '📚 Bookshelf', 'Könyvespolc': 'Bookshelf', 'Polcom': 'My shelf', 'Keresés': 'Search', 'Statisztika': 'Stats',
  'Barátok': 'Friends', 'Ajánlások': 'For you', 'Beállítások': 'Settings', 'Admin': 'Admin', 'Kilépés': 'Log out',
  'Betöltés…': 'Loading…', 'Bezár': 'Close', 'Mentés': 'Save', 'Mégse': 'Cancel', 'törlés': 'remove', 'Küldés': 'Send',
  'Új könyv jelent meg egy követett szerződtől': 'A followed author has a new book',
  // belépés, MFA, jóváhagyás
  'Belépés': 'Log in', 'Regisztráció': 'Sign up', 'Már van fiókom': 'I already have an account', 'Még nincs fiókom': "I don't have an account yet",
  'Jelszó (min. 8 karakter)': 'Password (min. 8 characters)', 'Jelszó': 'Password', 'E-mail': 'Email', 'E-mail cím': 'Email address',
  'Küldtünk egy megerősítő e-mailt, kattints a linkre!': 'We sent you a confirmation email – click the link!',
  '🔐 Kétlépcsős azonosítás': '🔐 Two-step verification',
  '1. Telepíts egy hitelesítő appot (Google Authenticator, Authy, 1Password…).': '1. Install an authenticator app (Google Authenticator, Authy, 1Password…).',
  '2. Olvasd be a QR-kódot:': '2. Scan the QR code:', '3. Írd be az appban látható 6 jegyű kódot:': '3. Enter the 6-digit code shown in the app:',
  'Írd be a hitelesítő appban látható 6 jegyű kódot.': 'Enter the 6-digit code from your authenticator app.',
  'Megerősítés': 'Confirm', 'Hibás vagy lejárt kód, próbáld újra.': 'Wrong or expired code, please try again.',
  'Hiba az eszköz beállításakor': 'Error while setting up the device', 'QR-kód': 'QR code', 'Nem tudom beolvasni': "I can't scan it",
  '⏳ Jóváhagyásra vár': '⏳ Waiting for approval',
  'A regisztrációd megtörtént, de az oldal használatához az adminisztrátor jóváhagyása szükséges.': 'You are registered, but an administrator needs to approve your account before you can use the site.',
  'Újraellenőrzés': 'Check again',
  // admin
  'E-mail előzetes jóváhagyása': 'Pre-approve an email', 'Ha az e-mail cím később regisztrál, azonnal jóváhagyott lesz.': 'If this email registers later, it will be approved immediately.',
  'Jóváhagy': 'Approve', 'Jóváhagyás': 'Approval', 'Visszavonás': 'Revoke', 'Felhasználók': 'Users', 'Jóváhagyva': 'Approved', 'Függőben': 'Pending',
  // polc
  'Elolvasott könyvek': 'Books I’ve read', 'Épp olvasom': 'Currently reading', 'Olvasandó': 'To be read',
  'még üres ez a polc…': 'this shelf is still empty…', 'csak én látom': 'only visible to me', 'kevesebb ▲': 'show less ▲',
  'Ma olvastam': 'Read today', 'ma még nem jelöltél haladást': 'no progress logged today yet', 'Hányadik oldalon tartasz': 'Which page are you on',
  'Megosztható kártya': 'Shareable card', 'Szűrés hangulat szerint': 'Filter by mood', 'mind': 'all',
  '🔍 keresés a polcon (cím, szerző)': '🔍 search your shelf (title, author)', 'Keresés a polcon': 'Search your shelf', 'Rendezés': 'Sort',
  'legutóbbi elöl': 'most recent first', 'cím szerint': 'by title', 'szerző szerint': 'by author', 'értékelés szerint': 'by rating',
  'Nincs ilyen könyv a polcodon.': "There's no such book on your shelf.", 'Keresd meg és vedd fel →': 'Find it and add it →',
  '📖 Elkezdtem olvasni': '📖 I started reading', '✅ Kiolvastam': '✅ I finished it', 'Összbenyomás': 'Overall',
  '📝 Olvasónapló – részletes értékelés, érzések, idézetek…': '📝 Reading journal – detailed rating, feelings, quotes…',
  'Saját rövid leírás, gondolatok…': 'Your short notes and thoughts…', '📣 Megosztható kártya (Instagram, TikTok)': '📣 Shareable card (Instagram, TikTok)',
  '🔒 Csak én látom (a barátaim és a nyilvános polcom elől is rejtve)': '🔒 Only me (hidden from friends and my public shelf)',
  '👯 Közös olvasás egy barátommal': '👯 Buddy read with a friend',
  'Mindketten látjátok egymás haladását, a jegyzetek pedig spoilermentesek: csak akkor látszanak, ha már ott tartasz.': 'You both see each other’s progress, and notes are spoiler-free: they only show once you reach that page.',
  'Barátod felhasználóneve vagy e-mail-címe': "Your friend's username or email", 'Meghívás': 'Invite',
  '📨 Ajánlom valakinek': '📨 Recommend to someone', 'Felhasználónév vagy e-mail-cím': 'Username or email', 'Rövid üzenet (nem kötelező)': 'Short message (optional)',
  'Ajánlás küldése': 'Send recommendation', '✔ Ajánlás elküldve': '✔ Recommendation sent', 'Törlés a polcról': 'Remove from shelf',
  '✔ Meghívó elküldve – a Közös olvasás oldalon követheted': '✔ Invite sent – follow it on the Buddy reads page',
  // haladás
  'Hol tartok?': 'Where am I?', 'oldal': 'page', 'össz.': 'total', 'Jelenlegi oldal': 'Current page', 'Összes oldal': 'Total pages',
  'add meg az oldalszámot a százalékhoz': 'enter the page count to see a percentage', 'mentve ✓': 'saved ✓', 'Haladás': 'Progress',
  // keresés, felvétel
  'Cím, szerző vagy a könyv linkje…': 'Title, author or a link to the book…', 'Könyv a linkből': 'Book from link', 'Könyv kézi felvétele': 'Add a book manually',
  'Cím *': 'Title *', 'Szerző(k), vesszővel elválasztva': 'Author(s), separated by commas', 'Megjelenés éve': 'Year published', 'ISBN (nem kötelező)': 'ISBN (optional)',
  'Borítókép linkje (nem kötelező)': 'Cover image link (optional)', 'Nem sikerült beolvasni a linket': "Couldn't read the link", 'vedd fel kézzel': 'add it manually',
  '✔ Hozzáadva': '✔ Added', 'Nem találod?': "Can't find it?", 'Másold be a könyv linkjét': 'Paste the link of the book',
  'A könyv mentése nem sikerült': "Couldn't save the book", 'Keresési hiba': 'Search error', 'Polcra': 'Add to shelf', 'Felvétel': 'Add',
  // olvasónapló
  '← Polcom': '← My shelf', 'Olvasónaplóm': 'My reading journal', 'Műfaj': 'Genre', 'Oldalszám': 'Pages', 'Megjelenés': 'Published', 'Polc': 'Shelf',
  'Elkezdtem': 'Started', 'Befejeztem': 'Finished', 'pl. krimi, fantasy': 'e.g. crime, fantasy', 'pl. 2021': 'e.g. 2021',
  'mentés…': 'saving…', 'mentve ✓ ': 'saved ✓', 'mentési hiba!': 'save failed!',
  'Értékelés': 'Rating', 'Részletes értékelés': 'Detailed rating', 'Gondolataim': 'My thoughts',
  'néhány szóban, amit éreztem és gondoltam…': 'a few words about what I felt and thought…',
  'Ezt éreztem olvasás közben': 'How it made me feel', 'más érzés…': 'other feeling…',
  'Hangulat-címkék': 'Mood tags', 'Milyen könyv ez? A polcon ezek szerint szűrhetsz.': 'What kind of book is it? You can filter your shelf by these.',
  'saját címke + Enter (pl. vonatos olvasás)': 'your own tag + Enter (e.g. train reading)',
  'Kedvenc idézetem': 'Favourite quote', 'az a mondat, ami velem maradt…': 'the sentence that stayed with me…', 'oldal / fejezet (nem kötelező)': 'page / chapter (optional)',
  'A történet íve': 'Story arc', 'Ajánlanám?': 'Would I recommend it?', 'Újraolvasnám?': 'Would I reread it?',
  'kinek ajánlanám? (pl. aki szereti a lassú krimiket)': 'who would I recommend it to? (e.g. fans of slow-burn mysteries)',
  'Röviden': 'In short', 'miről szól, pár mondatban…': 'what it’s about, in a few sentences…', 'Kedvenc szereplőim': 'Favourite characters',
  'név': 'name', 'miért szerettem…': 'why I loved them…', '+ szereplő': '+ character', 'Amit tanultam': 'What I learned',
  'gondolat, tanulság, ami megmarad…': 'a thought or lesson that stays…', 'Amit a legjobban szerettem': 'What I loved most',
  'jelenet, hangulat, egy pillanat…': 'a scene, a mood, a moment…', 'Ami kevésbé tetszett': 'What I liked less', 'nem kötelező': 'optional',
  'köszönöm a történetet · jöhet a következő könyv 📚': 'thank you for the story · on to the next book 📚', '#booktok #olvasónapló': '#booktok #readingjournal',
  'Ez a könyv nincs a polcodon.': "This book isn't on your shelf.", 'Vissza a polchoz': 'Back to the shelf', 'kedvenc': 'favourite',
  'most olvasom…': 'reading now…', 'kiolvastam ✓': 'finished ✓', 'TBR 📌': 'TBR 📌', 'Igen 💛': 'Yes 💛', 'Talán 🤍': 'Maybe 🤍', 'Nem igazán': 'Not really',
  // szempontok, érzések, ív, hangulatok
  'Történet': 'Story', 'cselekmény, ötlet': 'plot, idea', 'Szereplők': 'Characters', 'hitelesség, fejlődés': 'believability, growth',
  'Írásmód': 'Writing', 'stílus, nyelvezet': 'style, language', 'Hangulat': 'Mood', 'atmoszféra': 'atmosphere',
  'Olvasmányosság': 'Readability', 'tempó, „letehetetlenség”': 'pace, “unputdownability”',
  'boldog': 'happy', 'szomorú': 'sad', 'inspirált': 'inspired', 'izgatott': 'excited', 'megdöbbent': 'shocked', 'nosztalgikus': 'nostalgic',
  'dühös': 'angry', 'nyugodt': 'calm', 'ijedt': 'scared', 'szerelmes': 'in love', 'elgondolkodó': 'thoughtful', 'nevettem': 'laughing',
  'Kezdet': 'Beginning', 'mivel indult?': 'how did it start?', 'Bonyodalom': 'Rising action', 'mi történt?': 'what happened?',
  'Tetőpont': 'Climax', 'a nagy fordulat': 'the big twist', 'Lecsengés': 'Falling action', 'merre tartott?': 'where was it heading?',
  'Befejezés': 'Ending', 'hogyan zárult?': 'how did it end?',
  '🌧️ esős délután': '🌧️ rainy afternoon', '☀️ nyári olvasmány': '☀️ summer read', '❄️ téli, takarós': '❄️ cosy winter read', '😭 sírós': '😭 made me cry',
  '🍃 könnyed': '🍃 light', '🖤 sötét': '🖤 dark', '💌 romantikus': '💌 romantic', '🗺️ kalandos': '🗺️ adventurous', '🤔 elgondolkodtató': '🤔 thought-provoking',
  '🌀 plot twist': '🌀 plot twist', '🕯️ slow burn': '🕯️ slow burn', '⚔️ enemies to lovers': '⚔️ enemies to lovers', '🫶 found family': '🫶 found family',
  '📖 letehetetlen': '📖 unputdownable',
  // statisztika
  'Olvasási statisztikám': 'My reading stats', '🎁 Az olvasós évem': '🎁 My year in books', 'kiolvasott könyv': 'books finished', 'idén kiolvasva': 'finished this year',
  'elolvasott oldal': 'pages read', 'napos olvasási sorozat 🔥': 'day reading streak 🔥', 'napos sorozat – ma olvastál már?': 'day streak – read anything today?',
  'oldal / nap (30 napos átlag)': 'pages / day (30-day average)', 'átlagos értékelés ★': 'average rating ★', 'nap alatt olvasok ki egy könyvet': 'days to finish a book',
  'vár még a polcon': 'still waiting on the shelf', 'Most olvasom': 'Reading now',
  'Most nincs folyamatban könyv. A polcon egy könyvre kattintva jelezheted: „📖 Elkezdtem olvasni”.': 'Nothing in progress. Click a book on your shelf and choose “📖 I started reading”.',
  'még nincs haladás megadva': 'no progress logged yet', 'Olvasott oldalak – utolsó 30 nap': 'Pages read – last 30 days',
  'Ha a könyvnél megadod, hol tartasz, itt látod a napi olvasást.': 'Log your page in a book to see your daily reading here.',
  'Kiolvasott könyvek havonta': 'Books finished per month', 'Értékeléseim': 'My ratings', 'Még nincs értékelt könyv.': 'No rated books yet.',
  'Kedvenc szerzőim': 'Favourite authors', 'Még nincs kiolvasott könyv.': 'No finished books yet.', 'Műfajok': 'Genres',
  'Az olvasónaplóban megadott műfajok jelennek meg itt.': 'Genres from your reading journal show up here.', 'Leggyakoribb érzések': 'Most frequent feelings',
  'Az olvasónaplóban jelölt érzések jelennek meg itt.': 'Feelings from your reading journal show up here.',
  'jan': 'Jan', 'feb': 'Feb', 'márc': 'Mar', 'ápr': 'Apr', 'máj': 'May', 'jún': 'Jun', 'júl': 'Jul', 'aug': 'Aug', 'szept': 'Sep', 'okt': 'Oct', 'nov': 'Nov', 'dec': 'Dec',
  'január': 'January', 'február': 'February', 'március': 'March', 'április': 'April', 'május': 'May', 'június': 'June', 'július': 'July',
  'augusztus': 'August', 'szeptember': 'September', 'október': 'October', 'november': 'November', 'december': 'December',
  // évösszegző
  'az olvasós évem': 'my year in books', 'könyvet olvastál ki': 'books finished', 'az év kedvence': 'book of the year', '✍️ kedvenc szerződ': '✍️ your favourite author',
  '📅 a legolvasósabb hónapod': '📅 your biggest reading month', '💭 amit a legtöbbször éreztél': '💭 what you felt most', '🏷️ az éved hangulata': '🏷️ the mood of your year',
  '📚 kedvenc műfajod': '📚 your favourite genre', '🧱 a leghosszabb': '🧱 the longest', '⚡ egy szuszra': '⚡ in one sitting',
  '⭐ átlagos értékelésed': '⭐ your average rating', '🔥 olvasós napok': '🔥 reading days', 'Az évem könyvei': 'My books of the year',
  'Oszd meg!': 'Share it!', '📣 Összegző kép készítése': '📣 Create summary image', 'Év': 'Year', 'Kép készül…': 'Creating image…',
  // megosztás
  '📣 Megosztható kártya': '📣 Shareable card', 'Kártya készül…': 'Creating card…', 'Megosztás / letöltés': 'Share / download',
  '✔ Letöltve – feltöltheted Instagramra vagy TikTokra': '✔ Downloaded – post it on Instagram or TikTok', '✔ Megosztva': '✔ Shared', '✔ Letöltve': '✔ Downloaded',
  'A kép nem készült el (a borító nem tölthető be).': "Couldn't create the image (the cover didn't load).", 'A kép nem készült el.': "Couldn't create the image.",
  // közös olvasás
  'Közös olvasás 👯': 'Buddy reads 👯', '👯 Közös olvasás': '👯 Buddy reads', 'Meghívás ': 'Invitation', 'közös olvasásra hív:': 'invites you to a buddy read:',
  'Benne vagyok 💗': "I'm in 💗", 'Most nem': 'Not now', 'Még nincs közös olvasásod.': "You don't have any buddy reads yet.", 'A polcon': 'On your shelf',
  'kattints egy könyvre, és hívj meg valakit a „👯 Közös olvasás” résznél.': 'click a book and invite someone under “👯 Buddy read”.',
  'Olvass együtt egy barátoddal: látjátok egymás haladását, és oldalhoz kötött jegyzeteket írhattok – a másik jegyzete csak akkor jelenik meg, ha te is odaértél. Meghívni a polcon egy könyvre kattintva tudsz.': 'Read together with a friend: you see each other’s progress and can leave page-linked notes – your buddy’s note only appears once you’ve reached that page. Invite someone by clicking a book on your shelf.',
  'Te': 'You', 'Társad': 'Your buddy', 'kész ✓': 'done ✓', 'meghívás visszavonása': 'cancel invite', 'kilépés': 'leave',
  'Még nincs jegyzet. Írd le, mit gondolsz az adott oldalnál!': 'No notes yet. Write what you think at a given page!', 'jegyzet ehhez az oldalhoz…': 'note for this page…', 'Oldal': 'Page',
  // barátok
  'Barátaim 💗': 'My friends 💗', 'A barátaid azt látják, amit a': 'Your friends see what you share with them in', 'Beállításokban': 'Settings',
  'megosztasz velük. Egy-egy könyvet a polcon el is rejthetsz előlük.': '. You can also hide individual books on your shelf.',
  'Barát jelölése': 'Add a friend', 'felhasználónév vagy e-mail-cím': 'username or email', 'Jelölés': 'Send request', 'Jelöltek': 'Friend requests',
  'Elfogadom': 'Accept', 'Elutasítom': 'Decline', 'Még nincs barátod itt. Jelölj valakit a felhasználóneve alapján!': 'No friends here yet. Add someone by username or email!',
  'most épp nem olvas (vagy nem osztja meg)': 'not reading right now (or not sharing)', 'Polca →': 'Shelf →', 'Elküldött jelölések': 'Sent requests',
  'válaszra vár…': 'waiting for reply…', 'visszavonás': 'cancel', '← Barátaim': '← My friends', 'Még üres a polca (vagy semmit nem oszt meg).': 'Their shelf is empty (or they share nothing).',
  'Haladás ': 'Progress', 'Olvasandó polcomra': 'Add to my TBR', '✔ Az olvasandó polcodon (ha még nem volt rajta)': '✔ On your TBR shelf (if it wasn’t already)',
  // beállítások
  'Megjelenített név': 'Display name', 'Felhasználónév (ezzel találnak meg mások)': 'Username (others find you by this)', 'Nyelvek, amelyeken olvasok': 'Languages I read in',
  'Magyar': 'Hungarian', 'Angol': 'English', 'Német': 'German', 'Francia': 'French', 'Spanyol': 'Spanish', 'Olasz': 'Italian', 'Orosz': 'Russian',
  'Szlovák': 'Slovak', 'Román': 'Romanian', 'Lengyel': 'Polish', 'A polcom látható a jóváhagyott tagoknak': 'My shelf is visible to approved members',
  'Megosztható link (belépés szükséges):': 'Shareable link (login required):', 'A megosztáshoz adj meg felhasználónevet.': 'Set a username to share.',
  '✔ Mentve': '✔ Saved', 'Ez a felhasználónév már foglalt.': 'This username is already taken.', 'A felhasználónév 3–24 karakter lehet, csak a–z, 0–9 és _.': 'Username must be 3–24 characters: a–z, 0–9 and _ only.',
  'Mit látnak a barátaim?': 'What can my friends see?',
  'Csak a visszaigazolt barátaid látják, és csak azt, amit itt bekapcsolsz. Egy-egy könyvet a polcon „🔒 Csak én látom” jelöléssel el is rejthetsz.': 'Only confirmed friends can see it, and only what you switch on here. You can hide individual books with “🔒 Only me”.',
  '📚 A polcom': '📚 My shelf', 'milyen könyveim vannak és melyik polcon': 'which books I have and on which shelf', '📖 Haladás': '📖 Progress',
  'mit olvasok most és hol tartok': "what I'm reading and where I am", '⭐ Értékelések': '⭐ Ratings', 'csillagok és részletes szempontok': 'stars and detailed ratings',
  '📝 Rövid jegyzetek': '📝 Short notes', 'a könyvhöz írt saját leírásom': 'my own notes on the book', '📓 Olvasónapló': '📓 Reading journal',
  'érzések, idézet, hangulat-címkék, összefoglaló': 'feelings, quote, mood tags, summary', '📊 Befejezési dátumok': '📊 Finish dates', 'mikor olvastam ki a könyveket': 'when I finished books',
  'Nyelv': 'Language', 'A felület nyelve': 'Site language',
  // ajánló
  'Neked ajánljuk ✨': 'Picked for you ✨', 'Az elolvasott és jól értékelt könyveid, a kedvenc szerzőid és a barátaid kedvencei alapján.': 'Based on the books you’ve read and loved, your favourite authors and your friends’ favourites.',
  '🔔 Követett szerzők': '🔔 Followed authors', 'Ha új könyvük jelenik meg, a menüben az „Ajánlások” mellett jelzést kapsz.': 'When they publish a new book, you’ll see a badge next to “For you” in the menu.',
  'Még nem követsz senkit.': "You don't follow anyone yet.", 'Kedvenceid alapján:': 'Based on your favourites:', 'szerző neve (pl. Szabó Magda)': 'author name (e.g. Magda Szabó)',
  'Követés': 'Follow', 'Követés leállítása': 'Unfollow', '+ Olvasandó': '+ To read', 'nem érdekel': 'not interested', 'Ne ajánld többet': "Don't suggest again",
  '🔔 Új könyvek a követett szerzőidtől': '🔔 New books from authors you follow', 'az elmúlt két évben jelentek meg': 'published in the last two years',
  '👯 A barátaid kedvencei': '👯 Your friends’ favourites', 'Ajánlások keresése… 📚': 'Finding recommendations… 📚',
  'Most nem találtunk új ajánlást. Értékelj több könyvet, vagy kövess szerzőket!': 'No new recommendations right now. Rate more books or follow some authors!',
  'Tegyél fel néhány könyvet a polcodra és értékeld őket – ebből tanul az ajánló.': 'Add a few books to your shelf and rate them – that’s how the recommender learns.',
  '📨 Barátoktól kapott ajánlások': '📨 Recommendations from friends', 'Kapott ajánlások': 'Received recommendations', 'Még nincs ajánlás.': 'No recommendations yet.',
  'Ajánlja:': 'Recommended by:', 'Olvasandó polcomra ': 'Add to my TBR', 'Elvetem': 'Dismiss', '✔ Olvasandó polcon': '✔ On your TBR shelf', '✔ az olvasandó polcodon': '✔ on your TBR shelf',
  'Ajánlaná:': 'Would recommend:', 'igen 💛': 'yes 💛', 'talán': 'maybe', 'nem igazán': 'not really',
  'a TBR-listámon 📌': 'on my TBR 📌', 'az olvasós évem 📚': 'my year in books 📚', '📚 Könyvespolc · #booktok #olvasónapló': '📚 Bookshelf · #booktok #readingjournal',
  'kedvencem': 'my favourite', 'kiolvasott könyv ': 'books finished', 'leghosszabb sorozat': 'longest streak', 'átlagos értékelés': 'average rating',
  'Visszavonod a meghívást?': 'Cancel the invitation?', 'Kilépsz ebből a közös olvasásból? A közös jegyzetek is törlődnek.': 'Leave this buddy read? Your shared notes will be deleted too.',
  'Visszavonod a jelölést?': 'Cancel the friend request?', 'nincs értékelés': 'no rating',
  'Itt tudod jelölni a haladásodat. Kattints a polcon egy könyvre, és nyomd meg a „📖 Elkezdtem olvasni” gombot – utána itt egy érintéssel rögzítheted, hány oldalt olvastál.': 'Log your reading progress here. Click a book on your shelf and press “📖 I started reading” – then you can log the pages you read here with one tap.',
  'Nézet': 'View', 'nézet: automatikus': 'view: automatic', 'nézet: borítók': 'view: covers', 'nézet: gerincek': 'view: spines',
  'Nyelvszűrő:': 'Language filter:', 'nincs': 'none', '(a Beállításokban módosítható).': '(change it in Settings).',
  'Nem találod? Másold be a könyv linkjét (Bookline, Libri, Moly…), vagy': "Can't find it? Paste the book's link (Bookline, Libri, Moly…), or",
  'Beolvasás': 'Read link', 'Elolvastam': 'Read it', 'Olvasom': 'Reading', 'Nincs.': 'None.', 'Jóváhagyásra váró (': 'Waiting for approval (', 'Jóváhagyott felhasználók (': 'Approved users (',
  'E-mail előzetes jóváhagyása ': 'Pre-approve an email',
  '1. Telepíts egy hitelesítő appot (Google Authenticator, Microsoft Authenticator, Authy, 1Password…).': '1. Install an authenticator app (Google Authenticator, Microsoft Authenticator, Authy, 1Password…).',
  '2. Add hozzá a fiókot az appodhoz egy érintéssel:': '2. Add the account to your app with one tap:', '📲 Megnyitás a hitelesítő appban': '📲 Open in authenticator app',
  'Nem nyílt meg az app?': "The app didn't open?", '📋 Kulcs másolása': '📋 Copy key', '✔ Kimásolva': '✔ Copied', '📋 Beillesztés': '📋 Paste',
  'Az appban válaszd a „Kulcs megadása” / „Enter a setup key” lehetőséget, és illeszd be ezt a kulcsot (fióknév: Könyvespolc):': 'In the app choose “Enter a setup key” and paste this key (account name: Könyvespolc):',
  'Vagy olvasd be egy másik eszközzel ezt a QR-kódot:': 'Or scan this QR code with another device:',
  '2. Olvasd be a QR-kódot a telefonod hitelesítő appjával:': "2. Scan the QR code with your phone's authenticator app:",
  'Az appban válaszd a „Kulcs megadása” lehetőséget, és írd be ezt a kulcsot (fióknév: Könyvespolc):': 'In the app choose “Enter a setup key” and type this key (account name: Könyvespolc):',
  '3. Térj vissza ide, és írd be az appban látható 6 jegyű kódot:': '3. Come back here and enter the 6-digit code shown in the app:',
  'A vágólapra másolt kód beillesztése': 'Paste the code from the clipboard',
  'Oldalszám fotóról': 'Page number from a photo', '1. Ahol kezded': '1. Where you start', '2. Ahol abbahagytad': '2. Where you stopped',
  '📷 Fotó': '📷 Photo', 'felismerés…': 'reading…', 'Kezdő oldal': 'Start page', 'Záró oldal': 'End page', 'A könyv oldalszáma': 'Total pages of the book',
  'pl. 320': 'e.g. 320', 'a záró oldal kisebb a kezdőnél': 'the end page is lower than the start',
  'Fotózd le a lap sarkát az oldalszámmal – e-bookon a képernyőt a százalékkal.': 'Photograph the corner of the page with the page number – on an e-reader, the screen with the percentage.',
  'Nem találtam oldalszámot vagy százalékot a képen – írd be kézzel, vagy fotózd közelebbről.': "I couldn't find a page number or percentage – type it in, or take a closer photo.",
  'Nem sikerült felismerni': "Couldn't recognise it",
  'Megosztás a közösséggel (Instagram, TikTok)': 'Share with the community (Instagram, TikTok)', 'Megosztás a közösséggel': 'Share with the community',
  'eredeti': 'original', 'fordítás': 'translation', 'gépi fordítás': 'machine translation',
}

// Dinamikus szövegek (számokkal) mintái
const PATTERNS: [RegExp, string | ((...m: string[]) => string)][] = [
  [/^(.+) \((\d+)\)$/, (_, a, n) => (EN[a] ? `${EN[a]} (${n})` : `${a} (${n})`)],
  [/^(\d{4})\. (\S+): (\d+) könyv$/, (_, y, m, n) => `${EN[m] ?? m} ${y}: ${n} books`],
  [/^(\d+)\. (\d+)\.: (\d+) oldal$/, (_, m, d, n) => `${m}/${d}: ${n} pages`],
  [/^✔ (\d+) oldalt olvastál – szép volt! ✨$/, '✔ You read $1 pages – well done! ✨'],
  [/^📱 (\d+)% – add meg, hány oldalas a könyv, és átszámolom oldalra\.$/, '📱 $1% – enter the total pages and I’ll convert it to a page.'],
  [/^📱 (\d+)% → (\d+)\. oldal$/, '📱 $1% → page $2'],
  [/^Jóváhagyásra váró$/, 'Waiting for approval'], [/^Jóváhagyott felhasználók$/, 'Approved users'],
  [/^mutasd mind a (\d+) könyvet ▼$/, 'show all $1 books ▼'],
  [/^ma eddig (\d+) oldal ✨$/, '$1 pages so far today ✨'],
  [/^(\d+) \/ (\d+) oldal · (\d+)%$/, '$1 / $2 pages · $3%'],
  [/^(\d+)\. oldal$/, 'page $1'], [/^\. oldal$/, '. page'], [/^\. oldal · (\d+)%$/, '. page · $1%'],
  [/^(\d+) oldal$/, '$1 pages'], [/^(\d+) könyv$/, '$1 books'], [/^(\d+) nap alatt$/, 'in $1 days'], [/^(\d+) nap$/, '$1 days'],
  [/^· ~(\d+) olvasós nap van hátra$/, '· ~$1 reading days left'], [/^leghosszabb sorozat: (\d+) nap$/, 'longest streak: $1 days'],
  [/^(\d+) oldal ✨$/, '$1 pages ✨'], [/^(\d+)\. old\.$/, 'p. $1'],
  [/^✍️ (.+) további könyvei$/, '✍️ More by $1'], [/^💡 Mert szeretted: (.+)$/, '💡 Because you loved: $1'],
  [/^Várunk, hogy (.+) elfogadja a meghívást…$/, 'Waiting for $1 to accept…'],
  [/^(.+) és te$/, '$1 and you'], [/^📚 (.+) polca$/, "📚 $1's shelf"],
  [/^-ben még nincs kiolvasott könyv befejezési dátummal\. (.*)$/, ': no finished books with a finish date yet. Click “✅ I finished it” on a book and it will show up here.'],
  [/^(\d+) csillag$/, '$1 stars'], [/^(\d+),5 csillag$/, '$1.5 stars'],
  [/^átlag: (.+) ★$/, 'average: $1 ★'], [/^(.+) olvasónaplója$/, '$1 reading journal'],
]

export function tr(s: string): string {
  const m = s.match(/^(\s*)([\s\S]*?)(\s*)$/)!
  const core = m[2]
  if (!core) return s
  let out = EN[core]
  if (out === undefined) {
    for (const [re, rep] of PATTERNS) if (re.test(core)) { out = core.replace(re, rep as never); break }
  }
  return out === undefined ? s : m[1] + out + m[3]
}

// Kódban használt szövegekhez (pl. confirm, alert, vászonra rajzolt kép)
export const t = (s: string) => (getLang() === 'en' ? tr(s) : s)

const ATTRS = ['placeholder', 'title', 'aria-label', 'alt']
const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'CODE'])

// könyvcímek, szerzők és a tagok saját szövegei sosem fordítódnak felületi szövegként
const KEEP = '[data-no-translate], .spine, .detail h3, .detail p, .journal-meta h1, .journal-author, .rec-body strong, .rec-body small, .qr-body strong, .buddy-book strong, .buddy-book small, .slide b, .wall, .now-reading strong, .friend-main b, .results strong, .wrapped-head h1 span'
function skip(el: Element | null) {
  return !el || SKIP.has(el.tagName) || !!el.closest(KEEP)
}
function translateText(n: Text) {
  if (skip(n.parentElement)) return
  const v = n.nodeValue ?? ''
  if (!/[A-Za-zÁ-ű]/.test(v)) return
  const r = tr(v)
  if (r !== v) n.nodeValue = r
}
function translateAttrs(el: Element) {
  if (el.closest('[data-no-translate]') && !el.matches('input,textarea')) return
  for (const a of ATTRS) {
    const v = el.getAttribute(a)
    if (v) { const r = tr(v); if (r !== v) el.setAttribute(a, r) }
  }
}
function walk(root: Node) {
  if (root.nodeType === Node.TEXT_NODE) return translateText(root as Text)
  if (root.nodeType !== Node.ELEMENT_NODE) return
  const el = root as Element
  translateAttrs(el)
  if (SKIP.has(el.tagName) && el.tagName !== 'INPUT' && el.tagName !== 'TEXTAREA') return
  const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT)
  for (let n = tw.nextNode(); n; n = tw.nextNode()) {
    if (n.nodeType === Node.TEXT_NODE) translateText(n as Text); else translateAttrs(n as Element)
  }
}

// Angol módban az egész felület fordítása, a későbbi változásokkal együtt
export function startTranslation() {
  document.documentElement.lang = getLang()
  if (getLang() !== 'en') return
  document.title = tr(document.title)
  walk(document.body)
  new MutationObserver(muts => {
    for (const m of muts) {
      if (m.type === 'characterData') translateText(m.target as Text)
      else if (m.type === 'attributes') translateAttrs(m.target as Element)
      else m.addedNodes.forEach(walk)
    }
  }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS })
}
