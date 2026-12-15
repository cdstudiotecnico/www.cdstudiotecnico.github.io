# CD Studio Tecnico

Sito statico pubblicato su [www.cdstudiotecnico.it](https://www.cdstudiotecnico.it/).

## Lavorare e verificare in locale

Servono Node.js 22, npm e Python 3. Da questo repository:

```sh
npm ci
npm run check
npx playwright install chromium
npm run test:mobile
```

Per una semplice anteprima: `python3 -m http.server 8000`, poi aprire `http://localhost:8000/`.
Il test mobile avvia un server locale separato: controlla menu, banner cookie e percorso verso
il preventivo, blocca tutte le richieste esterne e non invia il modulo.

Dopo una modifica a `assets/css/main.css`, al markup della homepage o alle classi dinamiche,
eseguire `node scripts/rebuild-home-css.mjs`, verificare il diff di `index.html`
e includerlo nella modifica. La CI verifica che il CSS generato sia aggiornato.
Per le foto di galleria conservare gli originali e usare derivate WebP con
larghezze effettive nel `srcset`, dimensioni esplicite e caricamento differito
dalle foto oltre la prima.

## Pubblicazione e ripristino

La pubblicazione attuale resta GitHub Pages da `main`. Il workflow **Site quality**
controlla ogni push e pull request, ma non blocca il deploy automatico attuale.
Verificare il run e poi la homepage, il preventivo e le pagine modificate sul dominio pubblico.
Per annullare una modifica già pubblicata, fare un revert del commit e verificarne la nuova
pubblicazione, evitando riscritture della cronologia.

La bozza `.github/pages-gated.example.yml` non è attiva. Le condizioni per una futura migrazione
e il piano di ripristino sono in `.github/pages-rollout.md`. Non cambiare sorgente Pages,
branch rules o DNS durante un normale aggiornamento del sito.
