# On est complet !

Planning des séjours et des repas dans les maisons de famille (Solid 2 + TypeScript + Vite + Supabase).

```sh
npm install
npm run dev      # serveur de développement
npm run check    # vérification des types (tsc)
npm test         # tests des fonctions pures
npm run build    # génère dist/ : c'est ce dossier qu'il faut héberger
```

## Base de données

La sauvegarde d'un séjour passe par la fonction SQL `save_stay` (une seule transaction).
Exécuter `supabase/migrations/20261206_save_stay.sql` dans l'éditeur SQL de Supabase **avant** de déployer ce front.

Pour viser un autre projet Supabase : copier `.env.example` en `.env`.
