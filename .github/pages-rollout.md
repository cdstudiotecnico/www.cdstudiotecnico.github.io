# Migrazione futura a GitHub Actions per Pages (non attiva)

Il workflow `pages-gated.example.yml` resta fuori da `.github/workflows/`.
Il sito attuale non dipende da questa bozza.

Prima di attivare:
1. Verificare con accesso amministrativo che **Settings → Pages** sia impostato
   su deploy dal branch `main` e annotare directory di origine, dominio personalizzato,
   HTTPS e impostazioni dell'ambiente `github-pages`. Verificare che il repository
   consenta a GitHub Actions `pages: write` e `id-token: write`, e che le policy
   dell'ambiente consentano il deploy da `main`. Non modificare la protezione del branch.
2. Registrare l'ultimo SHA pubblicato e il run verde. Validare l'assemblaggio
   dell'artefatto senza deploy: file pubblico, sitemap, robots, immagini e
   `CNAME` devono essere presenti; `CNAME` deve essere `www.cdstudiotecnico.it`.
   Lasciare intatto il DNS. Concordare una finestra di modifica e il responsabile del rollback.
3. Solo dopo l'approvazione, copiare il workflow nella directory attiva
   e verificare nella PR che il job di qualità sia verde. Cambiare la sorgente
   Pages in **GitHub Actions**, mantenendo dominio e HTTPS, poi avviare il workflow
   su `main`. Confermare che `package` e `deploy` aspettino il successo dei test.
4. Appena il deploy termina, verificare HTTPS, homepage, sitemap, immagini e
   percorso preventivo sul dominio pubblico, e controllare che il sito
   distribuito corrisponda allo SHA testato. Nessun invio di moduli durante il collaudo.

Se il deploy fallisce o il dominio pubblico non si comporta come atteso, impedire nuovi
deploy del workflow, ripristinare **Deploy from a branch** con la sorgente registrata,
confermare dominio/HTTPS, e se necessario fare revert della modifica su `main`.
Rieseguire i controlli pubblici. Non modificare il DNS per tentare di riparare il deploy.
