# Simulateur Interactif — Recherche Tabou (TSP 2-opt)

Application web interactive de démonstration et de visualisation de la métaheuristique de **Recherche Tabou (*Tabu Search*)** appliquée au **Problème du Voyageur de Commerce (TSP)** sur un graphe 2D.

> Projet réalisé par **Aymen Zouita** (Groupe 8) dans le cadre du cours de **Théorie des graphes**.

---

## Fonctionnalités principales

### Moteur algorithmique & Mémoire
* **Voisinage 2-opt et Swap :** Exploration complète du voisinage à chaque itération avec calcul des distances euclidiennes et des variations de coût ($\Delta$).
* **Mémoire à court terme (Liste Tabou) :** Verrouillage des mouvements récents pendant une durée paramétrable (*Tenure Tabou*) afin d'éviter les retours en arrière et les optima locaux.
* **Critère d'aspiration :** Levée automatique de l'interdiction tabou lorsqu'un voisin interdit bat strictement le meilleur record global.
* **Mémoire à long terme (Diversification) :** Pénalisation dynamique des arêtes trop fréquemment utilisées en cas de stagnation.
* **Détecteur de cycles :** Identification en direct des parcours déjà visités lorsque la tenure tabou est trop faible.

### Outils pédagogiques & Analyse
* **Cerveau de l'Algorithme :** Inspection en temps réel de la Liste Tabou, des 5 meilleurs voisins candidats (avec prévisualisation au survol sur le graphe) et du pseudo-code synchronisé.
* **Comparaison avec la Descente Classique :** Benchmark automatique en arrière-plan et superposition visuelle du trajet où la recherche locale sans mémoire reste bloquée.
* **Laboratoire de sensibilité des Tenures :** Simulation comparative en un clic pour plusieurs durées de mémoire (`0`, `2`, `7`, `20`).
* **Courbe de convergence interactive :** Suivi en direct de la distance courante, du record global et des déclenchements d'aspiration, avec navigation par clic sur les itérations passées.
* **Mode Projecteur & Exports :** Affichage haute lisibilité pour amphithéâtre, tableau de trace exportable en `.csv`, sauvegarde/chargement de graphes en `.json` et capture `.png`.

---

## Raccourcis clavier

| Touche | Action |
| :--- | :--- |
| `→` (Flèche droite) | Étape suivante (`+1` itération) |
| `←` (Flèche gauche) | Étape précédente (`-1` itération) |
| `Espace` | Lecture / Pause |
| `R` | Réinitialiser le parcours |

---

## Stack technique

* **Frontend :** TypeScript, React, Tailwind CSS
* **Rendu graphique :** HTML5 Canvas natif
* **Build tool :** Vite

---

## Installation et exécution en local

Pour lancer le simulateur hors ligne (utile lors d'une présentation sans accès internet) :

```bash
# Cloner le dépôt
git clone [https://github.com/Aymen-hub-spec/recherche-tabou-tsp.git](https://github.com/Aymen-hub-spec/recherche-tabou-tsp.git)
cd recherche-tabou-tsp

# Installer les dépendances
npm install

# Démarrer le serveur local
npm run dev
