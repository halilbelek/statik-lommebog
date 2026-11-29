# Statik-lommebog

Hurtige statiske overslag efter Eurocodes med danske nationale annekser (DK NA). Den er lavet til fagledere, der skal give yngre ingeniører en opgave med forudsætninger, et profil eller tværsnit at regne på og et forventet resultat.

Åbn https://halilbelek.github.io/statik-lommebog/ i en browser.

**Installér som program på PC:** Åbn linket i Edge eller Chrome, og klik på installer-ikonet i adresselinjen (eller vælg menu → Apps → Installer dette websted som en app). Appen får eget vindue og ikon i startmenuen og virker også uden internet. Når du har net, henter den selv den nyeste version.

**Telefon:** Åbn linket og vælg "Føj til hjemmeskærm".

## Moduler
| Materiale | Elementer |
|---|---|
| Stål (EC3) | Bjælke med kipning, søjle, boltesamling |
| Træ (EC5) | Bjælke med kipning og k_def, søjle, samling med skruer, søm eller bolte |
| Beton (EC2) | Armeret bjælke, søjle med 2. orden (nominel krumning) |
| Murværk (EC6) | Væg med lodret last, Φ i toppen og midt i højden (anneks G) |
| Fundament (EC7) | Stribe- og punktfundament, DA3 og anneks D, drænet og udrænet |
| Samlinger | Bolte i stål (inkl. gennemlokning), kantsvejsning (retningsbestemt metode), anker i beton (klæbeanker og betonskrue efter EN 1992-4), anker i mur (ETA eller prøvning efter TR 053), træsamling (Johansen) |

## Normgrundlag (kontrolleret mod bygningsreglementet.dk 29-11-2026)
- DS/EN 1990 DK NA:2024: K_FI, lastkombinationer K1/K2 og ψ-faktorer.
- DS/EN 1991-1-1 DK NA:2024: nyttelaster og α_n.
- DS/EN 1993-1-1 DK NA:2019: γ_M0 = 1,1·γ0·γ3, γ_M1 = 1,2·γ0·γ3, f_y efter produktstandard, f = 1.
- DS/EN 1993-1-8 DK NA:2023: γ_M2 = 1,35·γ0·γ3.
- DS/EN 1995-1-1 DK NA:2024: γ_M = 1,35 for konstruktionstræ, 1,30 for limtræ og 1,35 for forbindelser; k_cr = 1,0; nedbøjning L/400.
- DS/EN 1992-1-1 DK NA:2024: γ_c = 1,45, γ_s = 1,20 og v_min.
- DS/EN 1996-1-1 DK NA:2019: γ_M = 1,60 (kat. I) og 1,70 (kat. II).
- DS/EN 1997-1 DK NA: γ_φ = 1,2, γ_cu = 1,8 og anneks D.
- DS/EN 1992-4 DK NA:2024, tabel 4.1: γ_Ms = 1,2·f_uk/f_yk ≥ 1,5 (træk), f_uk/f_yk ≥ 1,35 (forskydning), γ_Mc = 1,45·γ_inst; ved tvivl regnes betonen revnet.
- Ankre i murværk har ingen DK NA-regel. Bæreevner og γ_Mm (typisk 2,5) tages fra ankerets ETA.

## Begrænsninger
Appen giver overslag, ikke dokumentation:
- Bjælker regnes simpelt understøttede med jævnt fordelt last.
- Stål- og træsøjler regnes centralt belastede.
- Murværk regnes uden vindlast.
- Fundamenter regnes med centrisk, lodret last.

## Kode
`index.html` er den samlede app. Den er bygget af `src/core.js` (stål og laster), `src/core2.js` (træ, beton, murværk og fundament), `src/core3.js` (svejsning og ankre) og `src/mods.js` (felter og moduler).
