# Migrazione futura a GitHub Actions per Pages

Il workflow `.github/workflows/studio-pages-release.yml` è presente ma non pubblica finché Pages usa il ramo. Non cambia mai la sorgente. In modalità `dry_run` prova i test e crea l’artefatto senza pubblicare.

Prima di cambiare sorgente:
1. Verificare con accesso amministrativo che **Settings → Pages** sia impostato
   su deploy dal branch `main` e annotare directory di origine, dominio personalizzato,
   HTTPS e impostazioni dell'ambiente `github-pages`. Verificare che il repository
   consenta a GitHub Actions `pages: write` e `id-token: write`, e che le policy
   dell'ambiente consentano il deploy da `main`. Non modificare la protezione del branch.
2. Registrare l'ultimo SHA pubblicato e il run verde. Validare l'assemblaggio
   dell'artefatto senza deploy: file pubblico, sitemap, robots, immagini e
   `CNAME` devono essere presenti; `CNAME` deve essere `www.cdstudiotecnico.it`.
   Lasciare intatto il DNS. Concordare una finestra di modifica e il responsabile del rollback.
3. Solo dopo l’approvazione, cambiare la sorgente Pages in **GitHub Actions**, mantenendo dominio e HTTPS, poi avviare **Studio Pages release** su `main` senza `dry_run`. Confermare che `package` e `deploy` aspettino il successo dei test. Il deploy rifiuta un run relativo a uno SHA non più corrente.
4. Appena il deploy termina, verificare HTTPS, homepage, sitemap, immagini e
   percorso preventivo sul dominio pubblico, e controllare che il sito
   distribuito corrisponda allo SHA testato. Nessun invio di moduli durante il collaudo.

Se il deploy fallisce o il dominio pubblico non si comporta come atteso, impedire nuovi
deploy del workflow, ripristinare **Deploy from a branch** con la sorgente registrata,
confermare dominio/HTTPS, e se necessario fare revert della modifica su `main`.
Rieseguire i controlli pubblici. Non modificare il DNS per tentare di riparare il deploy.
