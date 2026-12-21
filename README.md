# Vœux de mobilité AMWay

Outil de tri des vœux de mobilité (France et étranger) relevés sur le site AMWay de l'ENSAM : filtres par affectation, pays, type de parcours, recherche plein texte, fiches détaillées et sélection personnelle gardée dans le navigateur.

Application statique, sans dépendance ni étape de build : HTML + CSS + JavaScript + un fichier de données JSON.

## Structure

```
index.html          structure de la page
css/style.css       styles (thèmes clair/sombre)
js/app.js           logique : filtres, tri, recherche, fiches, sélection
data/voeux.json     les 333 vœux, un par ligne (diffs Git lisibles)
scripts/            outils de maintenance (vérification des données)
deploy/             exemple de vhost Apache et script de déploiement
```

## Lancer en local

Les données sont chargées en `fetch`, la page ne fonctionne donc pas en double-cliquant sur `index.html` (`file://`). Servir le dossier :

```powershell
py -m http.server 8000
```

puis ouvrir <http://localhost:8000>.

## Modifier les données

`data/voeux.json` est un tableau d'objets, un par vœu. Clés principales : `id`, `t` (titre), `y` (année), `p` (pays), `v` (ville), `e` (établissement), `aff` (affectations : 1A, 2A, 2B, 2C), `tp`/`ts` (type de parcours), `th` (thématiques), `lg` (langues), `pl` (places), `f` (fiche : champs libres). Après une modification :

```powershell
py scripts/check_data.py
```

## Déployer

Le site est servi par Apache (document root = ce dossier). Voir `deploy/amway.conf` et `deploy/deploy.sh` :

```bash
DEPLOY_HOST=utilisateur@serveur sh deploy/deploy.sh
```

## Source des données

Données recopiées depuis amway.ensam.eu le 14 novembre 2026. Elles peuvent évoluer : vérifier chaque fiche sur le site officiel avant de formuler ses vœux. Projet non officiel, sans lien avec l'ENSAM.
