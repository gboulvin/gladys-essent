# Essent

Prix dynamiques Essent (Pays-Bas) : tarif électricité et gaz de l'heure et des heures à venir

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes.
2. Cherchez **Essent** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

L'intégration lit les prix dynamiques publics d'Essent (Pays-Bas uniquement, ni compte ni clé d'API). Dans l'onglet **Configuration**, choisissez le prix affiché : avec ou sans TVA. Le bouton **Tester la connexion à Essent** vérifie que le service répond.

## Utilisation

Retrouvez les appareils **Essent electricity** et **Essent gas**. Chacun donne le prix actuel, le prix de l'heure suivante, et le prix minimum, moyen et maximum du jour (en euros par kWh ou par m³). Ils se rafraîchissent chaque minute, et les tarifs changent à l'heure pile. Essent publie les prix du lendemain dans l'après-midi.

## Scènes et tableaux de bord

- **Déclencheur** _Prix horaire modifié_ : se déclenche quand un nouveau tarif horaire commence. Filtres : énergie et niveau de prix (bas, moyen, élevé : position dans la fourchette du jour). Variables : energy, level, price, next_price, unit.
- **Action** _Actualiser les prix Essent_ : récupère les derniers prix (sorties `electricity_price`, `gas_price`).
- **Action** _Trouver l'heure la moins chère_ : trouve le tarif horaire le moins cher des prochaines heures (sorties `start`, `hours_from_now`, `price`, `unit`).
- **Widget** _Prix Essent_ : prix actuel, niveau, heure la moins chère et courbe des heures à venir pour l'électricité ou le gaz, avec un bouton d'actualisation.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/gboulvin/gladys-essent/issues).
