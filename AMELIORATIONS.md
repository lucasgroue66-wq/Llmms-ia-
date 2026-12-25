# Les 50 améliorations de llmms ia (25 décembre 2026)

Tout est gratuit et sans nouvelle clé. Code : `lib/fiches.js`, `lib/plus.js` (serveur), `plus.js`, `plus.css` (site).

## Une IA plus forte
1. 30 fiches d'expert Roblox, envoyées seulement quand elles servent (vol, tycoon, sauvegarde, combat…)
2. 8 fiches pour les jeux web, les sites et les bots
3. Documentation officielle Roblox : elle vérifie qu'une méthode existe au lieu d'inventer
4. Calculatrice exacte
5. Wikipédia
6. Lecture d'une page web dont tu donnes l'adresse
7. Conversion de monnaies au taux du jour
8. Recherche web en panne : Wikipédia prend le relais
9. Mémoire des recherches récentes (économise le quota gratuit)
10. Elle connaît la date et l'heure
11. Mode réparation : elle reconnaît les erreurs Roblox et JavaScript courantes
12. « Ce que l'IA doit savoir sur toi » dans les paramètres
13. « retiens que… » et « oublie que… » dans le chat
14. Fiche projet par discussion
15. Longueur des réponses au choix
16. Niveau d'explication au choix (débutant, normal, pro)
17. Elle tient compte de tes 👎 et de leur raison
18. Longues discussions : seule la dernière version de chaque script est renvoyée
19. Modèle « Auto » qui choisit selon la demande
20. Réponse coupée : elle continue et recolle toute seule
21. IA saturée : elle patiente et réessaie toute seule

## Du meilleur code
22. Détection des erreurs de syntaxe JavaScript avant de te donner un jeu
23. Analyseur Luau corrigé (fausses alertes sur les « if » en une ligne et les tirets dans les textes)
24. Alerte quand du JavaScript se glisse dans du Luau (`!=`, `&&`, `++`…)
25. Alertes sur d'autres fonctions Roblox obsolètes ou risquées
26. Alerte quand un script attend un RemoteEvent que personne ne crée
27. Code en couleurs
28. Téléchargement de chaque code avec le bon nom
29. Export de tous les scripts dans un fichier `.rbxmx` pour Studio
30. Comparaison entre deux versions d'un script
31. Longs codes repliés

## Un chat plus pratique
32. Vrais tableaux
33. Listes imbriquées, cases à cocher, citations, séparateurs
34. Suggestions de suite sous la réponse
35. Modifier un message déjà envoyé
36. Continuer dans une copie de la discussion
37. Plus court, plus détaillé, plus simple
38. Refaire avec un autre modèle
39. « Améliorer ma demande »
40. File d'attente : écris pendant qu'elle répond
41. Fichiers joints (.lua, .txt, .json, .html, .csv…)
42. Commandes avec `/`
43. 12 prompts prêts, plus les tiens
44. Brouillon gardé si la page se ferme
45. Épingler une discussion
46. Renommer une discussion
47. Annuler une suppression
48. Sauvegarder et restaurer toutes les discussions
49. Prévenir quand la réponse est prête
50. Taille du texte et bouton « tout en bas »

## Corrigé au passage
- Sur téléphone, la page était trop large et le bouton Envoyer sortait de l'écran.
- « ↻ Refaire » perdait les photos jointes.
- Le menu affichait encore « 15 messages / jour ».

# 50 idées de plus : des modèles plus puissants

**Réflexion.** 1 Deux réponses comparées (Effort max) · 2 Réponse notée puis corrigée · 3 Gros travail découpé en étapes · 4 Liste de tes demandes cochée · 5 Calculs refaits · 6 Une question si c'est trop flou · 7 Effort automatique · 8 Plan critiqué avant le code · 9 Autre méthode après des échecs · 10 Certitude affichée
**Modèles.** 11 Classement au Labo · 12 Meilleur modèle par tâche · 13 Un rapide écrit, un fort corrige · 14 Relecteur différent de l'auteur · 15 Secours Groq, Cerebras, Mistral · 16 Nouveaux modèles testés chaque semaine · 17 Modèles en panne mis de côté · 18 Créativité par tâche · 19 Consignes par modèle · 20 Les plus forts gardés pour les demandes dures
**Roblox.** 21 10 systèmes testés (`bibliotheque/`) · 22 Vrai compilateur Luau · 23 Tests écrits et exécutés · 24 Place lue avant de coder · 25 Modifications ciblées · 26 Test à plusieurs joueurs · 27 Contrôle anti-triche · 28 Mesure du serveur avant / après · 29 Photos du décor vérifiées · 30 Point de retour
**Connaissances.** 31 Recherche par le sens · 32 Tes scripts comme modèles · 33 Nouveautés Roblox · 34 1 043 guides officiels · 35 Bugs déjà résolus · 36 Réponses aimées · 37 Exemples parfaits · 38 PDF · 39 Vidéos YouTube · 40 Sources comparées
**Mémoire et mesure.** 41 Projets · 42 Résumé automatique · 43 Décisions · 44 Tâches · 45 Note sur 100 à chaque version · 46 Erreurs fréquentes · 47 Duel à l'aveugle · 48 Réponses réutilisées · 49 Temps par modèle · 50 Consigne courte

## À régler une fois
- **Studio** (26, 28) : recopier le plugin (⚙ → Paramètres développeur → 🎮 Connecter → Copier le plugin).
- **Notes, classement et compteurs** (11, 12, 16, 45, 46, 48, 49) : il faut la base Upstash / Vercel KV reliée au projet. Le Labo (`/labo.html`) dit si elle l'est.
- **Secours** (15), facultatif : `GROQ_API_KEY`, `CEREBRAS_API_KEY` ou `MISTRAL_API_KEY` dans Vercel.
- `CRON_SECRET`, facultatif : protège la tâche de chaque semaine.

Moteurs inclus : luau-web (MIT) et pdf.js (Apache 2.0), licences dans `vendor/`. Guides : dépôt public Roblox/creator-docs.
