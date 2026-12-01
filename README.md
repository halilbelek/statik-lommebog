# Statik-lommebog

Hurtige statiske overslag efter Eurocodes med danske nationale annekser (DK NA). Den er lavet til fagledere, der skal give yngre ingeniører en opgave med forudsætninger, et profil eller tværsnit at regne på og et forventet resultat.

Åbn https://halilbelek.github.io/statik-lommebog/ i en browser.

**Installér som program på PC:** Åbn linket i Edge eller Chrome, og klik på installer-ikonet i adresselinjen (eller vælg menu → Apps → Installer dette websted som en app). Appen får eget vindue og ikon i startmenuen og virker også uden internet. Når du har net, henter den selv den nyeste version.

**Telefon:** Åbn linket og vælg "Føj til hjemmeskærm".

## Moduler
| Materiale | Elementer |
|---|---|
| Stål (EC3) | Bjælke med kipning og statiske modeller, søjle, taggitter (N-, V- og sadelgitter i SHS/RHS) |
| Træ (EC5) | Bjælke med kipning, k_def og statiske modeller, søjle |
| Beton (EC2) | Armeret bjælke, søjle med 2. orden (nominel krumning), væg armeret/uarmeret (12.6.5), præfab-bjælker fra Spæncom- og Peikko DELTABEAM-katalog |
| Fundament (EC7) | Stribe- og punktfundament, DA3 og anneks D, drænet og udrænet, vandret last, moment og excentricitet (B'), glidning |
| Samlinger | Bolte i stål (inkl. gennemlokning), kantsvejsning (retningsbestemt metode), anker i beton (klæbeanker og betonskrue efter EN 1992-4), anker i mur (ETA eller prøvning efter TR 053), træsamling (Johansen) |

## Skitser og PDF
Hver fane viser en skitse af det indtastede (statisk model, laster, tværsnit, samling). Knappen **PDF …** laver en PDF-rapport (forside, kolofon, forudsætninger, skitse, resultat og mellemregninger). PDF'en kan gemmes på pc/telefon eller deles, fx på mail. PDF-værktøjet (html2canvas og jsPDF) hentes fra cdnjs første gang og virker derefter også offline.

## Normgrundlag (kontrolleret mod bygningsreglementet.dk 29-11-2026)
- DS/EN 1990 DK NA:2024: K_FI, lastkombinationer K1/K2 og ψ-faktorer.
- DS/EN 1991-1-1 DK NA:2024: nyttelaster og α_n.
- DS/EN 1993-1-1 DK NA:2019: γ_M0 = 1,1·γ0·γ3, γ_M1 = 1,2·γ0·γ3, f_y efter produktstandard, f = 1.
- DS/EN 1993-1-8 DK NA:2023: γ_M2 = 1,35·γ0·γ3.
- DS/EN 1995-1-1 DK NA:2024: γ_M = 1,35 for konstruktionstræ, 1,30 for limtræ og 1,35 for forbindelser; k_cr = 1,0; nedbøjning L/400.
- DS/EN 1992-1-1 DK NA:2024: γ_c = 1,45, γ_s = 1,20 og v_min.
- Uarmeret beton: γ_c = 1,60 og α_cc,pl = 1,0 (DS/EN 1992-1-1 DK NA:2024).
- Præfab-bjælker: katalogværdier fra Bjælker/søjler-programmet (DATA rev. L), status UKONTROLLERET.
- DS/EN 1997-1 DK NA: γ_φ = 1,2, γ_cu = 1,8 og anneks D.
- DS/EN 1992-4 DK NA:2024, tabel 4.1: γ_Ms = 1,2·f_uk/f_yk ≥ 1,5 (træk), f_uk/f_yk ≥ 1,35 (forskydning), γ_Mc = 1,45·γ_inst; ved tvivl regnes betonen revnet.
- Ankre i murværk har ingen DK NA-regel. Bæreevner og γ_Mm (typisk 2,5) tages fra ankerets ETA.

## Begrænsninger
Appen giver overslag, ikke dokumentation:
- Bjælker (stål, træ, beton) kan regnes som simpelt understøttet, indspændt–simpelt, indspændt i begge ender, konsol og kontinuert over 2 eller 3 lige fag, med jævn last og én punktlast; kontinuerte bjælker med mønsterbelastning. Taggitre regnes som stangsystem; knudepunkter kontrolleres ikke. Præfab-bjælker kontrolleres kun for det, kataloget giver (Spæncom: bøjning, spænd, revnemoment, nedbøjning; DELTABEAM: bøjning, forskydning, nedbøjning, brand).
- Stål- og træsøjler regnes centralt belastede.
- Fundamenter regnes uden sætninger.

## Kode
`index.html` er den samlede app. Den bygges med `src/build.py` ud fra `src/ui2.html`, `src/core.js` (stål og laster), `src/core2.js` (træ, beton, murværk og fundament), `src/core3.js` (svejsning og ankre) og `src/mods.js` (felter og moduler).
