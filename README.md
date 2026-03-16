# Fly ERP Stock Dashboard

Dashboard React + Vite pour analyser un export CSV WooCommerce et calculer le taux de disponibilité des produits publiés par magasin.

## Ce que fait l'app

- prend en compte uniquement les lignes avec `Publié = 1`
- lit les colonnes :
  - `Méta : custom_stock_cholet`
  - `Méta : custom_stock_epinal`
  - `Méta : custom_stock_bretagne`
- considère un produit disponible quand la cellule contient un nombre `> 0`
- considère `no`, `0` et cellule vide comme non disponibles
- affiche les taux par magasin, le nombre de références, les unités cumulées et les chevauchements entre magasins

## Lancer en local

```bash
npm install
npm run dev
```

## Build production

```bash
npm run build
```

Le dossier généré est `dist`.

## Déploiement Vercel

- pousser le projet sur GitHub
- importer le repo dans Vercel
- Vercel détecte Vite automatiquement
- build command : `npm run build`
- output directory : `dist`

## Important

L'app n'est pas liée à un CSV précis. Tu peux charger un nouvel export chaque mois depuis l'interface.
