# Foundations sheet music: sources and rights

Each lesson in Bell Piano Foundations opens with the piece below (page 1). The short drill that was there before is page 2.

**Rights.** Works first published before 1932 are in the public domain in the United States as of January 1, 2027. All 19 tunes used here are older than that. Every page is our own engraving and beginner arrangement, written from the tune itself. No modern edition or arrangement was copied, because those can be under copyright even when the tune is not. Lesson 1 is an original piece.

This covers the United States. Check local rules before selling in other countries. It is a research record, not legal advice.

| # | Lesson title | Piece | Why it fits | Origin and source |
| --- | --- | --- | --- | --- |
| 1 | Welcome to the Piano | Hello, Middle C | **Original.** No public domain piece found that uses only the C keys with both hands | Written for this playbook |
| 2 | Finger Numbers | Mary Had a Little Lamb | Every note carries its finger number | Tune shared with "Goodnight, Ladies", [published 1867](https://en.wikipedia.org/wiki/Goodnight,_Ladies) |
| 3 | Your First Five Notes | Lightly Row | Uses exactly C D E F G | 19th century German tune, ["Hänschen klein"](https://de.wikibooks.org/wiki/Liederbuch/_H%C3%A4nschen_klein) |
| 4 | Understanding Rhythm | Hot Cross Buns | Steady repeated beats | Street cry [printed by 1767](https://en.wikipedia.org/wiki/Hot_Cross_Buns_(song)); also in [The Baby's Bouquet](https://gutenberg.org/cache/epub/25432/pg25432-images.html) (19th century) |
| 5 | Quarter and Half Notes | Twinkle, Twinkle, Little Star | Only quarter and half notes | ["Ah! vous dirai-je, maman", 1761](https://en.wikipedia.org/wiki/Ah!_vous_dirai-je,_maman) |
| 6 | Whole Notes and Rests | When the Saints Go Marching In | Phrases start on a rest and end on a whole note | Traditional spiritual, [recorded 1923](https://en.wikipedia.org/wiki/When_the_Saints_Go_Marching_In), [in print with music by 1924](https://barrypopik.com/blog/when_the_saints_go_marching) |
| 7 | Right-Hand Practice | London Bridge | Right-hand melody with steps and skips | Modern tune [in print by 1879](https://en.wikipedia.org/wiki/London_Bridge_Is_Falling_Down); also in [The Baby's Bouquet](https://gutenberg.org/cache/epub/25432/pg25432-images.html) |
| 8 | Left-Hand Practice | Go Tell Aunt Rhody | Five-finger melody, set for left hand in bass clef | Tune from [Rousseau, *Le devin du village*, 1752](https://en.wikipedia.org/wiki/Go_Tell_Aunt_Rhody) |
| 9 | Hands Together | Au clair de la lune | Simple melody over held left-hand notes | [18th century French song](https://en.wikipedia.org/wiki/Au_clair_de_la_lune) |
| 10 | Musical Dynamics | Surprise Symphony Theme | Soft, softer, then the famous loud chord | [Haydn, Symphony No. 94, 1791](https://imslp.org/wiki/Symphony_No.94_in_G_major,_Hob.I:94_(Haydn,_Joseph)) |
| 11 | Legato and Staccato | Skip to My Lou | Staccato "skips" answered by one legato phrase | 1840s play-party song, [indexed in Wolford, *The Play-Party in Indiana*, 1916](https://www.traditionalmusic.co.uk/playparty-indiana/indiana-play-party.html) |
| 12 | C Major Scale | C Major Scale | The scale itself, one octave, hands separate | After [Hanon, *The Virtuoso Pianist*, 1873](https://imslp.org/wiki/The_Virtuoso_Pianist_(Hanon,_Charles-Louis)), No. 39 |
| 13 | Introduction to Chords | Jingle Bells (Chorus) | C, F and G chords under a five-finger melody | [James Pierpont, 1857](https://imslp.org/wiki/The_One_Horse_Open_Sleigh_(Pierpont,_James)) |
| 14 | Musical Phrasing | Long, Long Ago | Clear question and answer phrases | [Thomas Haynes Bayly, 1830s](https://imslp.org/wiki/Long,_Long_Ago_(Bayly,_Thomas_Haynes)) |
| 15 | Reading the Grand Staff | Frère Jacques | Each phrase passes from treble to bass | [French round, printed 1811](https://en.wikipedia.org/wiki/Fr%C3%A8re_Jacques) |
| 16 | Introduction to Pedaling | Prelude in C (Opening) | One chord and one pedal change per bar | [J. S. Bach, BWV 846, 1722](https://imslp.org/wiki/Prelude_and_Fugue_in_C_major,_BWV_846_(Bach,_Johann_Sebastian)). Bars 1–4 and 16–19, in eighth notes, second half up an octave |
| 17 | Hand Independence | Canon Theme | Left hand repeats while the right hand changes speed | [Pachelbel, c. 1680](https://imslp.org/wiki/Canon_and_Gigue_in_D_major,_P.37_(Pachelbel,_Johann)), moved to C |
| 18 | Expressive Playing | Largo (New World Symphony) | Slow lyrical theme with rise and fall | [Dvořák, Op. 95, published 1894](https://imslp.org/wiki/Symphony_No.9,_Op.95_(Dvo%C5%99%C3%A1k,_Anton%C3%ADn)), moved to C |
| 19 | Performance Preparation | Minuet in G | A classic first recital piece | [Christian Petzold, 1725](https://imslp.org/wiki/Minuet_in_G_major,_BWV_Anh.114_(Pezold,_Christian)). First 16 bars, left hand simplified |
| 20 | Final Performance | Ode to Joy | Chords, slurs, staccato and dynamics in one piece | [Beethoven, Symphony No. 9, 1824](https://imslp.org/wiki/Symphony_No.9,_Op.125_(Beethoven,_Ludwig_van)) |

## How the notes were checked

- **Lesson 16** was compared note by note with a public domain digital score of BWV 846.
- **Lesson 19** was compared with a public domain [Mutopia edition](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=258).
- **Lessons 4 and 6** were compared with published note listings of the tunes.
- **The rest** were written from the well-known tunes. A piano teacher should play through all 20 before launch; Susan has the final say on fingering and level.

## Adding or changing pieces

The music lives in `prisma/data/foundations-pieces.ts`. `npx tsx prisma/sheet-music.ts` puts it into an existing database. It can be run again safely and does not touch uploaded files, student progress, or lesson text someone has edited (only an unedited fingering note is updated). Pages can also be reordered, removed or replaced in Curriculum.
