/**
 * Text analysis engine for "Description Libre" and "Hybride" modes.
 * Extracts personality signals, skills, interests and life context from raw French text,
 * then maps them to dimension scores compatible with the career matching engine.
 */

export interface TextAnalysisResult {
  dimensionScores: Record<string, number>;
  sectorSignals: Record<string, number>;
  detectedTraits: string[];
  missingDimensions: string[];
  confidence: number;
  confidenceLabel: string;
  wordCount: number;
}

type KeywordDef = { dims?: Record<string, number>; sectors?: Record<string, number>; traits?: string[] };

const KEYWORD_MAP: Record<string, KeywordDef> = {
  // --- SOCIAL / COMMUNICATION ---
  "social": { dims: { intelligence_emotionnelle: 2, style_travail: 1 }, sectors: { "Ressources Humaines": 20, "Médias & Communication": 10 }, traits: ["Sociabilité"] },
  "sociable": { dims: { intelligence_emotionnelle: 2 }, sectors: { "Ressources Humaines": 20 }, traits: ["Sociabilité"] },
  "convaincre": { dims: { intelligence_emotionnelle: 1, objectifs: 1 }, sectors: { "Entrepreneuriat": 20, "Médias & Communication": 15 }, traits: ["Persuasion"] },
  "communiquer": { dims: { intelligence_emotionnelle: 1 }, sectors: { "Médias & Communication": 20 }, traits: ["Communication"] },
  "communication": { dims: { intelligence_emotionnelle: 1 }, sectors: { "Médias & Communication": 20 }, traits: ["Communication"] },
  "parler en public": { dims: { intelligence_emotionnelle: 2, objectifs: 1 }, sectors: { "Médias & Communication": 25, "Éducation & Formation": 15 }, traits: ["Prise de parole"] },
  "parler": { dims: { intelligence_emotionnelle: 1 }, sectors: { "Médias & Communication": 10 } },
  "discours": { dims: { intelligence_emotionnelle: 1 }, sectors: { "Médias & Communication": 15 } },
  "empathie": { dims: { intelligence_emotionnelle: 3 }, sectors: { "Ressources Humaines": 25, "Santé & Médecine": 15 }, traits: ["Empathie"] },
  "écoute": { dims: { intelligence_emotionnelle: 2 }, sectors: { "Ressources Humaines": 15, "Santé & Médecine": 10 } },
  "équipe": { dims: { style_travail: 1, intelligence_emotionnelle: 1 }, sectors: {} },
  "collaborer": { dims: { style_travail: 1, intelligence_emotionnelle: 1 }, sectors: {} },
  "relations": { dims: { intelligence_emotionnelle: 1 }, sectors: { "Ressources Humaines": 10 } },
  "diplomatie": { dims: { intelligence_emotionnelle: 2 }, sectors: { "Droit & Justice": 10, "Ressources Humaines": 15 }, traits: ["Diplomatie"] },

  // --- LEADERSHIP / ENTREPRENEURIAT ---
  "organiser": { dims: { style_travail: 2, objectifs: 1 }, sectors: { "Entrepreneuriat": 15, "Médias & Communication": 10 }, traits: ["Organisation"] },
  "organis": { dims: { style_travail: 2, objectifs: 1 }, sectors: { "Entrepreneuriat": 15 }, traits: ["Organisation"] },
  "événement": { dims: { style_travail: 1 }, sectors: { "Médias & Communication": 20, "Entrepreneuriat": 15 }, traits: ["Organisation d'événements"] },
  "leadership": { dims: { objectifs: 2, style_travail: 2 }, sectors: { "Entrepreneuriat": 20 }, traits: ["Leadership"] },
  "leader": { dims: { objectifs: 2, style_travail: 2 }, sectors: { "Entrepreneuriat": 20 }, traits: ["Leadership"] },
  "diriger": { dims: { objectifs: 2, style_travail: 2 }, sectors: { "Entrepreneuriat": 20 }, traits: ["Leadership"] },
  "entreprendre": { dims: { objectifs: 3, valeurs: 1 }, sectors: { "Entrepreneuriat": 30 }, traits: ["Esprit entrepreneurial"] },
  "entrepreneur": { dims: { objectifs: 3, valeurs: 1 }, sectors: { "Entrepreneuriat": 30 }, traits: ["Esprit entrepreneurial"] },
  "entreprise": { dims: { objectifs: 2 }, sectors: { "Entrepreneuriat": 20 } },
  "startup": { dims: { objectifs: 2 }, sectors: { "Technologie & Numérique": 20, "Entrepreneuriat": 20 }, traits: ["Innovation"] },
  "créer": { dims: { objectifs: 2, interets: 1 }, sectors: { "Entrepreneuriat": 15, "Médias & Communication": 10 } },
  "créatif": { dims: { interets: 2, personnalite: 1 }, sectors: { "Médias & Communication": 25, "Technologie & Numérique": 10 }, traits: ["Créativité"] },
  "créative": { dims: { interets: 2, personnalite: 1 }, sectors: { "Médias & Communication": 25 }, traits: ["Créativité"] },
  "créativité": { dims: { interets: 2 }, sectors: { "Médias & Communication": 25 }, traits: ["Créativité"] },
  "innovation": { dims: { interets: 2, aptitudes_cognitives: 1 }, sectors: { "Technologie & Numérique": 20, "Entrepreneuriat": 10 }, traits: ["Innovation"] },
  "gestion": { dims: { aptitudes_cognitives: 1, objectifs: 1 }, sectors: { "Entrepreneuriat": 20, "Finance & Comptabilité": 10 } },
  "management": { dims: { objectifs: 2, style_travail: 1 }, sectors: { "Management & Conseil": 30, "Entrepreneuriat": 20 }, traits: ["Management"] },
  "stratégie": { dims: { aptitudes_cognitives: 2, objectifs: 1 }, sectors: { "Entrepreneuriat": 20 } },
  "projet": { dims: { style_travail: 1 }, sectors: { "Entrepreneuriat": 10, "Technologie & Numérique": 10 } },
  "vente": { dims: { objectifs: 1, intelligence_emotionnelle: 1 }, sectors: { "Entrepreneuriat": 25 } },
  "marketing": { dims: { objectifs: 1, interets: 1 }, sectors: { "Marketing & Communication": 30, "Entrepreneuriat": 15, "Médias & Communication": 15 } },
  "commerce": { dims: { objectifs: 1 }, sectors: { "Entrepreneuriat": 25 } },
  "business": { dims: { objectifs: 1 }, sectors: { "Entrepreneuriat": 25 } },

  // --- TECHNOLOGIE / NUMÉRIQUE ---
  "ordinateur": { dims: { interets: 2, aptitudes_cognitives: 1 }, sectors: { "Technologie & Numérique": 25 } },
  "informatique": { dims: { aptitudes_cognitives: 2, interets: 2 }, sectors: { "Technologie & Numérique": 30 }, traits: ["Informatique"] },
  "numérique": { dims: { aptitudes_cognitives: 1, interets: 1 }, sectors: { "Technologie & Numérique": 25 } },
  "technologie": { dims: { aptitudes_cognitives: 1, interets: 2 }, sectors: { "Technologie & Numérique": 25 } },
  "tech": { dims: { aptitudes_cognitives: 1, interets: 2 }, sectors: { "Technologie & Numérique": 25 } },
  "code": { dims: { aptitudes_cognitives: 2, interets: 2 }, sectors: { "Technologie & Numérique": 30 }, traits: ["Programmation"] },
  "coder": { dims: { aptitudes_cognitives: 2, interets: 2 }, sectors: { "Technologie & Numérique": 30 }, traits: ["Programmation"] },
  "programmer": { dims: { aptitudes_cognitives: 2, interets: 2 }, sectors: { "Technologie & Numérique": 30 }, traits: ["Programmation"] },
  "logiciel": { dims: { aptitudes_cognitives: 1 }, sectors: { "Technologie & Numérique": 25 } },
  "algorithme": { dims: { aptitudes_cognitives: 2 }, sectors: { "Technologie & Numérique": 25 }, traits: ["Esprit logique"] },
  "data": { dims: { aptitudes_cognitives: 2, interets: 1 }, sectors: { "Technologie & Numérique": 25, "Industrie & Ingénierie": 15 }, traits: ["Analyse de données"] },
  "intelligence artificielle": { dims: { aptitudes_cognitives: 2, interets: 2 }, sectors: { "Technologie & Numérique": 35 }, traits: ["IA / Machine Learning"] },
  "cybersécurité": { dims: { aptitudes_cognitives: 2 }, sectors: { "Technologie & Numérique": 30 }, traits: ["Sécurité informatique"] },
  "réseau": { dims: { aptitudes_cognitives: 1 }, sectors: { "Technologie & Numérique": 20 } },
  "développeur": { dims: { aptitudes_cognitives: 2, interets: 2 }, sectors: { "Technologie & Numérique": 30 }, traits: ["Développement"] },
  "web": { dims: { aptitudes_cognitives: 1, interets: 1 }, sectors: { "Technologie & Numérique": 20 } },
  "application": { dims: { aptitudes_cognitives: 1 }, sectors: { "Technologie & Numérique": 20 } },
  "intelligence": { dims: { aptitudes_cognitives: 1 }, sectors: { "Technologie & Numérique": 10, "Industrie & Ingénierie": 10 } },

  // --- SANTÉ / MÉDECINE ---
  "médecine": { dims: { interets: 2, valeurs: 1 }, sectors: { "Santé & Médecine": 35 }, traits: ["Vocation médicale"] },
  "santé": { dims: { valeurs: 1 }, sectors: { "Santé & Médecine": 25 } },
  "soigner": { dims: { intelligence_emotionnelle: 1, valeurs: 2 }, sectors: { "Santé & Médecine": 30 }, traits: ["Vocation soignante"] },
  "infirmier": { dims: { intelligence_emotionnelle: 1, valeurs: 2 }, sectors: { "Santé & Médecine": 35 }, traits: ["Soins infirmiers"] },
  "médecin": { dims: { interets: 2, aptitudes_cognitives: 1, valeurs: 2 }, sectors: { "Santé & Médecine": 35 }, traits: ["Médecine"] },
  "pharmacie": { dims: { aptitudes_cognitives: 1 }, sectors: { "Santé & Médecine": 30 } },
  "biologie": { dims: { aptitudes_cognitives: 2, interets: 1 }, sectors: { "Industrie & Ingénierie": 25, "Santé & Médecine": 20 }, traits: ["Biologie"] },
  "chirurgie": { dims: { aptitudes_cognitives: 2, valeurs: 2 }, sectors: { "Santé & Médecine": 35 } },
  "dentiste": { dims: { aptitudes_cognitives: 1, valeurs: 1 }, sectors: { "Santé & Médecine": 35 } },
  "kinésithérapeute": { dims: { intelligence_emotionnelle: 1, valeurs: 1 }, sectors: { "Santé & Médecine": 30, "Santé & Bien-être": 15 } },
  "psychologie": { dims: { intelligence_emotionnelle: 2, interets: 2 }, sectors: { "Ressources Humaines": 20, "Santé & Médecine": 20 }, traits: ["Psychologie"] },
  "psychiatrie": { dims: { intelligence_emotionnelle: 2, aptitudes_cognitives: 1 }, sectors: { "Santé & Médecine": 35 } },
  "nutrition": { dims: { valeurs: 1 }, sectors: { "Santé & Médecine": 20, "Santé & Bien-être": 20 } },

  // --- SCIENCES / RECHERCHE ---
  "science": { dims: { aptitudes_cognitives: 2, interets: 2 }, sectors: { "Industrie & Ingénierie": 30 }, traits: ["Scientifique"] },
  "recherche": { dims: { aptitudes_cognitives: 2, interets: 1 }, sectors: { "Industrie & Ingénierie": 30 } },
  "analyser": { dims: { aptitudes_cognitives: 2 }, sectors: { "Industrie & Ingénierie": 20, "Finance & Comptabilité": 15 }, traits: ["Esprit analytique"] },
  "laboratoire": { dims: { aptitudes_cognitives: 2, interets: 1 }, sectors: { "Industrie & Ingénierie": 35 } },
  "chimie": { dims: { aptitudes_cognitives: 2 }, sectors: { "Industrie & Ingénierie": 35 }, traits: ["Chimie"] },
  "physique": { dims: { aptitudes_cognitives: 2 }, sectors: { "Industrie & Ingénierie": 35 }, traits: ["Physique"] },
  "mathématiques": { dims: { aptitudes_cognitives: 3 }, sectors: { "Industrie & Ingénierie": 25, "Finance & Comptabilité": 20 }, traits: ["Mathématiques"] },
  "maths": { dims: { aptitudes_cognitives: 2 }, sectors: { "Industrie & Ingénierie": 20, "Finance & Comptabilité": 15 } },
  "calcul": { dims: { aptitudes_cognitives: 1 }, sectors: { "Industrie & Ingénierie": 15, "Finance & Comptabilité": 10 } },
  "statistiques": { dims: { aptitudes_cognitives: 2 }, sectors: { "Industrie & Ingénierie": 25, "Finance & Comptabilité": 20 } },
  "expérience": { dims: { aptitudes_cognitives: 1 }, sectors: { "Industrie & Ingénierie": 10 } },

  // --- FINANCE / ÉCONOMIE ---
  "finance": { dims: { aptitudes_cognitives: 2, objectifs: 1 }, sectors: { "Finance & Comptabilité": 35 }, traits: ["Finance"] },
  "économie": { dims: { aptitudes_cognitives: 2, interets: 1 }, sectors: { "Finance & Comptabilité": 30 }, traits: ["Économie"] },
  "banque": { dims: { aptitudes_cognitives: 1 }, sectors: { "Finance & Comptabilité": 30 } },
  "comptabilité": { dims: { aptitudes_cognitives: 2 }, sectors: { "Finance & Comptabilité": 30 }, traits: ["Comptabilité"] },
  "audit": { dims: { aptitudes_cognitives: 2 }, sectors: { "Finance & Comptabilité": 30 } },
  "investissement": { dims: { aptitudes_cognitives: 1, objectifs: 1 }, sectors: { "Finance & Comptabilité": 30 } },
  "budget": { dims: { aptitudes_cognitives: 1 }, sectors: { "Finance & Comptabilité": 20 } },
  "argent": { dims: { objectifs: 1 }, sectors: { "Finance & Comptabilité": 15 } },
  "richesse": { dims: { objectifs: 1 }, sectors: { "Finance & Comptabilité": 10, "Entrepreneuriat": 10 } },

  // --- DROIT / JURIDIQUE ---
  "droit": { dims: { aptitudes_cognitives: 2, interets: 2 }, sectors: { "Droit & Justice": 35 }, traits: ["Droit"] },
  "juridique": { dims: { aptitudes_cognitives: 1 }, sectors: { "Droit & Justice": 30 } },
  "avocat": { dims: { aptitudes_cognitives: 2, intelligence_emotionnelle: 1 }, sectors: { "Droit & Justice": 35 }, traits: ["Droit"] },
  "justice": { dims: { valeurs: 2, interets: 1 }, sectors: { "Droit & Justice": 25 }, traits: ["Sens de la justice"] },
  "loi": { dims: { aptitudes_cognitives: 1 }, sectors: { "Droit & Justice": 25 } },
  "tribunal": { dims: { aptitudes_cognitives: 1 }, sectors: { "Droit & Justice": 30 } },
  "notaire": { dims: { aptitudes_cognitives: 1 }, sectors: { "Droit & Justice": 30 } },
  "magistrat": { dims: { aptitudes_cognitives: 2, valeurs: 2 }, sectors: { "Droit & Justice": 35 } },

  // --- ARTS / DESIGN ---
  "art": { dims: { interets: 2, personnalite: 1 }, sectors: { "Médias & Communication": 30 }, traits: ["Sensibilité artistique"] },
  "dessin": { dims: { interets: 2 }, sectors: { "Médias & Communication": 30 }, traits: ["Arts visuels"] },
  "peinture": { dims: { interets: 2 }, sectors: { "Médias & Communication": 25 }, traits: ["Arts visuels"] },
  "design": { dims: { interets: 2, aptitudes_cognitives: 1 }, sectors: { "Médias & Communication": 30 }, traits: ["Design"] },
  "graphique": { dims: { interets: 2 }, sectors: { "Médias & Communication": 30 }, traits: ["Design graphique"] },
  "photographie": { dims: { interets: 2 }, sectors: { "Médias & Communication": 25 }, traits: ["Photographie"] },
  "musique": { dims: { interets: 2, personnalite: 1 }, sectors: { "Médias & Communication": 25 }, traits: ["Musique"] },
  "mode": { dims: { interets: 2 }, sectors: { "Médias & Communication": 20, "Entrepreneuriat": 10 }, traits: ["Mode"] },
  "créer du contenu": { dims: { interets: 2 }, sectors: { "Médias & Communication": 30 } },
  "film": { dims: { interets: 2 }, sectors: { "Médias & Communication": 25 } },
  "cinéma": { dims: { interets: 2 }, sectors: { "Médias & Communication": 25 } },
  "écriture": { dims: { interets: 2, personnalite: 1 }, sectors: { "Médias & Communication": 25 }, traits: ["Écriture"] },
  "journalisme": { dims: { interets: 2, aptitudes_cognitives: 1 }, sectors: { "Médias & Communication": 30 }, traits: ["Journalisme"] },

  // --- ÉDUCATION ---
  "enseigner": { dims: { intelligence_emotionnelle: 1, valeurs: 2 }, sectors: { "Éducation & Formation": 35 }, traits: ["Pédagogie"] },
  "enseignement": { dims: { intelligence_emotionnelle: 1, valeurs: 2 }, sectors: { "Éducation & Formation": 35 }, traits: ["Pédagogie"] },
  "professeur": { dims: { intelligence_emotionnelle: 1, valeurs: 2 }, sectors: { "Éducation & Formation": 35 }, traits: ["Enseignement"] },
  "éducation": { dims: { valeurs: 1 }, sectors: { "Éducation & Formation": 30 } },
  "formation professionnelle": { dims: { valeurs: 1 }, sectors: { "Éducation & Formation": 25 } },
  "formation": { dims: { valeurs: 1 }, sectors: {} },
  "pédagogie": { dims: { intelligence_emotionnelle: 2, valeurs: 1 }, sectors: { "Éducation & Formation": 30 }, traits: ["Pédagogie"] },
  "tuteur": { dims: { intelligence_emotionnelle: 1 }, sectors: { "Éducation & Formation": 25 } },
  "enfants": { dims: { intelligence_emotionnelle: 1, valeurs: 1 }, sectors: { "Éducation & Formation": 20, "Ressources Humaines": 15 } },
  "jeunes": { dims: { intelligence_emotionnelle: 1 }, sectors: { "Éducation & Formation": 20 } },
  "école": { dims: { valeurs: 1 }, sectors: { "Éducation & Formation": 15 } },

  // --- INGÉNIERIE ---
  "ingénierie": { dims: { aptitudes_cognitives: 2, interets: 2 }, sectors: { "Industrie & Ingénierie": 35 }, traits: ["Ingénierie"] },
  "ingénieur": { dims: { aptitudes_cognitives: 2, interets: 2 }, sectors: { "Industrie & Ingénierie": 35 }, traits: ["Ingénierie"] },
  "construction": { dims: { aptitudes_cognitives: 1, style_travail: 1 }, sectors: { "Industrie & Ingénierie": 30, "Environnement & Énergie": 5 } },
  "bâtiment": { dims: { aptitudes_cognitives: 1 }, sectors: { "Industrie & Ingénierie": 30 } },
  "mécanique": { dims: { aptitudes_cognitives: 2, interets: 1 }, sectors: { "Industrie & Ingénierie": 30 }, traits: ["Mécanique"] },
  "électrique": { dims: { aptitudes_cognitives: 2 }, sectors: { "Industrie & Ingénierie": 30 } },
  "électronique": { dims: { aptitudes_cognitives: 2 }, sectors: { "Industrie & Ingénierie": 30, "Technologie & Numérique": 20 } },
  "robotique": { dims: { aptitudes_cognitives: 2, interets: 2 }, sectors: { "Industrie & Ingénierie": 30, "Technologie & Numérique": 20 } },
  "industrie": { dims: { aptitudes_cognitives: 1 }, sectors: { "Industrie & Ingénierie": 25 } },
  "fabrication": { dims: { aptitudes_cognitives: 1, style_travail: 1 }, sectors: { "Industrie & Ingénierie": 25 } },

  // --- AGRICULTURE / ENVIRONNEMENT ---
  "dehors": { dims: { style_travail: 1, valeurs: 1 }, sectors: { "Environnement & Énergie": 20 } },
  "terrain": { dims: { style_travail: 1 }, sectors: { "Environnement & Énergie": 20, "Industrie & Ingénierie": 10 } },
  "nature": { dims: { valeurs: 2, interets: 1 }, sectors: { "Environnement & Énergie": 30 }, traits: ["Amour de la nature"] },
  "agriculture": { dims: { valeurs: 1, interets: 1 }, sectors: { "Environnement & Énergie": 35 }, traits: ["Agriculture"] },
  "environnement": { dims: { valeurs: 2, interets: 1 }, sectors: { "Environnement & Énergie": 30 }, traits: ["Écologie"] },
  "écologie": { dims: { valeurs: 2, interets: 1 }, sectors: { "Environnement & Énergie": 30 }, traits: ["Écologie"] },
  "durable": { dims: { valeurs: 2 }, sectors: { "Environnement & Énergie": 20 } },
  "plantes": { dims: { interets: 1, valeurs: 1 }, sectors: { "Environnement & Énergie": 25 } },
  "animaux": { dims: { intelligence_emotionnelle: 1, valeurs: 1 }, sectors: { "Environnement & Énergie": 25, "Santé & Médecine": 10 } },
  "forêt": { dims: { valeurs: 1 }, sectors: { "Environnement & Énergie": 25 } },

  // --- ALIMENTATION & RESTAURATION ---
  "cuisine": { dims: { interets: 2, style_travail: 1 }, sectors: { "Alimentation & Restauration": 35 }, traits: ["Passion culinaire"] },
  "cuisinier": { dims: { interets: 2, valeurs: 1 }, sectors: { "Alimentation & Restauration": 40 }, traits: ["Cuisine professionnelle"] },
  "cuisinière": { dims: { interets: 2, valeurs: 1 }, sectors: { "Alimentation & Restauration": 40 }, traits: ["Cuisine professionnelle"] },
  "chef": { dims: { objectifs: 1, interets: 2 }, sectors: { "Alimentation & Restauration": 35 } },
  "culinaire": { dims: { interets: 2 }, sectors: { "Alimentation & Restauration": 35 }, traits: ["Arts culinaires"] },
  "gastronomie": { dims: { interets: 2 }, sectors: { "Alimentation & Restauration": 40 }, traits: ["Gastronomie"] },
  "gastronomique": { dims: { interets: 2 }, sectors: { "Alimentation & Restauration": 35 } },
  "restaurant": { dims: { objectifs: 1, interets: 1 }, sectors: { "Alimentation & Restauration": 35 }, traits: ["Restauration"] },
  "pâtissier": { dims: { interets: 2 }, sectors: { "Alimentation & Restauration": 40 }, traits: ["Pâtisserie"] },
  "pâtisserie": { dims: { interets: 2 }, sectors: { "Alimentation & Restauration": 40 }, traits: ["Pâtisserie"] },
  "recette": { dims: { interets: 2, valeurs: 1 }, sectors: { "Alimentation & Restauration": 30 } },
  "boulangerie": { dims: { interets: 2 }, sectors: { "Alimentation & Restauration": 35 } },
  "traiteur": { dims: { interets: 1 }, sectors: { "Alimentation & Restauration": 35 } },
  "restaurateur": { dims: { objectifs: 2 }, sectors: { "Alimentation & Restauration": 40, "Entrepreneuriat": 20 } },

  // --- ARTISANAT & MÉTIERS MANUELS ---
  "artisan": { dims: { style_travail: 1, interets: 2 }, sectors: { "Artisanat & Métiers Manuels": 35 }, traits: ["Métier manuel"] },
  "menuisier": { dims: { interets: 2 }, sectors: { "Artisanat & Métiers Manuels": 40 } },
  "menuiserie": { dims: { interets: 1 }, sectors: { "Artisanat & Métiers Manuels": 35 } },
  "soudeur": { dims: { interets: 1 }, sectors: { "Artisanat & Métiers Manuels": 40 } },
  "couture": { dims: { interets: 2 }, sectors: { "Artisanat & Métiers Manuels": 35, "Arts & Culture": 20 } },
  "plombier": { dims: { interets: 1 }, sectors: { "Artisanat & Métiers Manuels": 40 } },
  "électricien": { dims: { aptitudes_cognitives: 1 }, sectors: { "Artisanat & Métiers Manuels": 40 } },

  // --- TRANSPORT & LOGISTIQUE ---
  "logistique": { dims: { aptitudes_cognitives: 1, style_travail: 1 }, sectors: { "Transport & Logistique": 35 } },
  "transport": { dims: { style_travail: 1 }, sectors: { "Transport & Logistique": 30 } },
  "chauffeur": { dims: { style_travail: 1 }, sectors: { "Transport & Logistique": 30 } },
  "douane": { dims: { aptitudes_cognitives: 1 }, sectors: { "Transport & Logistique": 30, "Droit & Justice": 15 } },

  // --- IMMOBILIER ---
  "immobilier": { dims: { objectifs: 1, interets: 1 }, sectors: { "Immobilier": 35 }, traits: ["Immobilier"] },
  "promoteur": { dims: { objectifs: 2 }, sectors: { "Immobilier": 35, "Construction & Architecture": 20 } },

  // --- LANGUES & INTERNATIONAL ---
  "traducteur": { dims: { aptitudes_cognitives: 1 }, sectors: { "Langues & International": 40 } },
  "traduction": { dims: { aptitudes_cognitives: 1 }, sectors: { "Langues & International": 35 } },
  "diplomate": { dims: { intelligence_emotionnelle: 1, objectifs: 1 }, sectors: { "Langues & International": 40, "Droit & Justice": 20 } },
  "export": { dims: { objectifs: 1 }, sectors: { "Langues & International": 30, "Entrepreneuriat": 20 } },
  "import": { dims: { objectifs: 1 }, sectors: { "Langues & International": 30 } },

  // --- SPORT ---
  "sport": { dims: { interets: 2, personnalite: 1 }, sectors: { "Santé & Bien-être": 35 }, traits: ["Passion du sport"] },
  "sportif": { dims: { interets: 2, personnalite: 1 }, sectors: { "Santé & Bien-être": 35 }, traits: ["Sportivité"] },
  "entraîner": { dims: { intelligence_emotionnelle: 1, objectifs: 1 }, sectors: { "Santé & Bien-être": 30, "Éducation & Formation": 10 } },
  "coach": { dims: { intelligence_emotionnelle: 1, objectifs: 1 }, sectors: { "Santé & Bien-être": 25, "Entrepreneuriat": 10 }, traits: ["Coaching"] },
  "football": { dims: { interets: 2, style_travail: 1 }, sectors: { "Santé & Bien-être": 35 } },
  "basket": { dims: { interets: 2 }, sectors: { "Santé & Bien-être": 30 } },
  "fitness": { dims: { interets: 1, valeurs: 1 }, sectors: { "Santé & Bien-être": 30 } },

  // --- PERSONNALITÉ / TRAITS ---
  "calme": { dims: { personnalite: 1, style_travail: 1 }, sectors: { "Industrie & Ingénierie": 10 }, traits: ["Calme"] },
  "patient": { dims: { personnalite: 1, intelligence_emotionnelle: 1 }, sectors: { "Éducation & Formation": 10, "Santé & Médecine": 10 }, traits: ["Patience"] },
  "rigueur": { dims: { aptitudes_cognitives: 1, personnalite: 1 }, sectors: {}, traits: ["Rigueur"] },
  "rigoureux": { dims: { aptitudes_cognitives: 1, personnalite: 1 }, sectors: {}, traits: ["Rigueur"] },
  "autonome": { dims: { style_travail: 2, valeurs: 1 }, sectors: {}, traits: ["Autonomie"] },
  "indépendant": { dims: { style_travail: 2, valeurs: 1 }, sectors: {}, traits: ["Indépendance"] },
  "curieux": { dims: { aptitudes_cognitives: 1, interets: 1 }, sectors: {}, traits: ["Curiosité"] },
  "ambitieux": { dims: { objectifs: 2, valeurs: 1 }, sectors: {}, traits: ["Ambition"] },
  "ambitieuse": { dims: { objectifs: 2, valeurs: 1 }, sectors: {}, traits: ["Ambition"] },
  "passionné": { dims: { interets: 2, personnalite: 1 }, sectors: {}, traits: ["Passion"] },
  "passionnée": { dims: { interets: 2, personnalite: 1 }, sectors: {}, traits: ["Passion"] },
  "déterminé": { dims: { objectifs: 2, personnalite: 1 }, sectors: {}, traits: ["Détermination"] },
  "persévérant": { dims: { objectifs: 2, personnalite: 1 }, sectors: {}, traits: ["Persévérance"] },
  "créer mon entreprise": { dims: { objectifs: 3, valeurs: 1 }, sectors: { "Entrepreneuriat": 35 }, traits: ["Esprit entrepreneurial"] },
  "rêve": { dims: { objectifs: 1 }, sectors: {} },
  "rêver": { dims: { objectifs: 1 }, sectors: {} },

  // --- CONTRAINTES / CONTEXTE ---
  "travail dehors": { dims: { style_travail: 2, valeurs: 1 }, sectors: { "Environnement & Énergie": 20, "Santé & Bien-être": 10 } },
  "pas ordinateur": { dims: { style_travail: 1 }, sectors: { "Environnement & Énergie": 10, "Ressources Humaines": 10 } },
  "déteste ordinateur": { dims: { style_travail: -1 }, sectors: { "Technologie & Numérique": -20 } },
  "voyager": { dims: { style_travail: 1, valeurs: 1 }, sectors: { "Entrepreneuriat": 10 }, traits: ["Mobilité"] },
  "international": { dims: { objectifs: 1, valeurs: 1 }, sectors: { "Entrepreneuriat": 10, "Droit & Justice": 5 } },
  "langues": { dims: { aptitudes_cognitives: 1, valeurs: 1 }, sectors: { "Médias & Communication": 10, "Entrepreneuriat": 10 } },
  "français": { dims: { aptitudes_cognitives: 1 }, sectors: {} },
  "anglais": { dims: { aptitudes_cognitives: 1 }, sectors: { "Entrepreneuriat": 5, "Technologie & Numérique": 5 } },
  "bénévolat": { dims: { valeurs: 2, intelligence_emotionnelle: 1 }, sectors: { "Ressources Humaines": 25 }, traits: ["Altruisme"] },
  "humanitaire": { dims: { valeurs: 2, intelligence_emotionnelle: 2 }, sectors: { "Ressources Humaines": 35 }, traits: ["Humanitaire"] },
  "aider": { dims: { intelligence_emotionnelle: 1, valeurs: 1 }, sectors: { "Ressources Humaines": 20, "Santé & Médecine": 15 } },

  // --- ÉTUDES ---
  "étudiant": { dims: { contexte_vie: 1 }, sectors: {} },
  "licence": { dims: { contexte_vie: 1 }, sectors: {} },
  "master": { dims: { contexte_vie: 1 }, sectors: {} },
  "doctorat": { dims: { contexte_vie: 1, aptitudes_cognitives: 1 }, sectors: { "Industrie & Ingénierie": 15 } },
  "lycée": { dims: { contexte_vie: 1 }, sectors: {} },
  "terminale": { dims: { contexte_vie: 1 }, sectors: {} },
  "bac": { dims: { contexte_vie: 1 }, sectors: {} },
  "diplôme": { dims: { contexte_vie: 1 }, sectors: {} },
  "université": { dims: { contexte_vie: 1 }, sectors: {} },
  "stage": { dims: { contexte_vie: 1, competences: 1 }, sectors: {} },
  "alternance": { dims: { contexte_vie: 1, style_travail: 1 }, sectors: {} },
  "expérience professionnelle": { dims: { competences: 2 }, sectors: {} },
};

const ALL_DIMENSIONS = [
  "personnalite",
  "intelligence_emotionnelle",
  "aptitudes_cognitives",
  "interets",
  "valeurs",
  "style_travail",
  "objectifs",
  "competences",
  "contexte_vie",
];

export function analyzeText(text: string): TextAnalysisResult {
  const lower = text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

  const dimScores: Record<string, number> = {};
  const sectorSignals: Record<string, number> = {};
  const detectedTraitsSet = new Set<string>();

  for (const [keyword, def] of Object.entries(KEYWORD_MAP)) {
    const normalizedKw = keyword.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    if (!lower.includes(normalizedKw)) continue;

    if (def.dims) {
      for (const [dim, val] of Object.entries(def.dims)) {
        dimScores[dim] = (dimScores[dim] ?? 5) + val;
      }
    }
    if (def.sectors) {
      for (const [sec, val] of Object.entries(def.sectors)) {
        sectorSignals[sec] = (sectorSignals[sec] ?? 0) + val;
      }
    }
    if (def.traits) {
      for (const t of def.traits) detectedTraitsSet.add(t);
    }
  }

  for (const dim of ALL_DIMENSIONS) {
    dimScores[dim] = Math.max(0, Math.min(10, dimScores[dim] ?? 5));
  }

  const covered = ALL_DIMENSIONS.filter((d) => dimScores[d] !== 5);
  const missing = ALL_DIMENSIONS.filter((d) => dimScores[d] === 5 && d !== "contexte_vie");

  const wordCount = text.trim().split(/\s+/).length;
  const textRichness = Math.min(1, wordCount / 80);
  const signalDensity = covered.length / ALL_DIMENSIONS.length;
  const confidenceRaw = Math.round((textRichness * 0.4 + signalDensity * 0.6) * 100);
  const confidence = Math.min(85, Math.max(10, confidenceRaw));

  let confidenceLabel = "Faible";
  if (confidence >= 70) confidenceLabel = "Bonne";
  else if (confidence >= 50) confidenceLabel = "Modérée";
  else if (confidence >= 35) confidenceLabel = "Correcte";

  return {
    dimensionScores: dimScores,
    sectorSignals,
    detectedTraits: Array.from(detectedTraitsSet).slice(0, 6),
    missingDimensions: missing.slice(0, 6),
    confidence,
    confidenceLabel,
    wordCount,
  };
}

const DIMENSION_QUESTIONS: Record<string, { texte: string; options: Array<{ valeur: string; label: string }> }> = {
  objectifs: {
    texte: "Quel est ton objectif professionnel principal ?",
    options: [
      { valeur: "salarie_stable", label: "Être salarié(e) avec un emploi stable" },
      { valeur: "entrepreneur", label: "Créer ma propre entreprise" },
      { valeur: "impact_social", label: "Avoir un impact social ou humanitaire" },
      { valeur: "revenus_eleves", label: "Atteindre des revenus élevés" },
      { valeur: "expertise", label: "Devenir expert(e) dans mon domaine" },
    ],
  },
  style_travail: {
    texte: "Comment préfères-tu travailler ?",
    options: [
      { valeur: "equipe", label: "En équipe, avec beaucoup d'échanges" },
      { valeur: "seul", label: "Seul(e), de façon autonome" },
      { valeur: "terrain", label: "Sur le terrain, en déplacement" },
      { valeur: "bureau", label: "Au bureau, dans un environnement stable" },
      { valeur: "flexible", label: "En mode flexible, télétravail possible" },
    ],
  },
  valeurs: {
    texte: "Quelle valeur compte le plus pour toi dans ton travail ?",
    options: [
      { valeur: "utilite", label: "Être utile aux autres" },
      { valeur: "liberte", label: "Liberté et autonomie" },
      { valeur: "reussite", label: "Réussite et reconnaissance" },
      { valeur: "stabilite", label: "Sécurité et stabilité" },
      { valeur: "innovation", label: "Innover et créer" },
    ],
  },
  interets: {
    texte: "Qu'est-ce qui te passionne le plus ?",
    options: [
      { valeur: "creer_analyser", label: "Créer plutôt qu'analyser" },
      { valeur: "resoudre_problemes", label: "Résoudre des problèmes complexes" },
      { valeur: "aider_personnes", label: "Aider et accompagner des personnes" },
      { valeur: "comprendre_monde", label: "Comprendre le monde et la société" },
      { valeur: "construire_produire", label: "Construire et produire des choses concrètes" },
    ],
  },
  aptitudes_cognitives: {
    texte: "Quel type de tâche intellectuelle te convient le mieux ?",
    options: [
      { valeur: "logique_analyse", label: "Logique, calcul et analyse" },
      { valeur: "redaction_expression", label: "Rédaction et expression" },
      { valeur: "gestion_planification", label: "Gestion et planification" },
      { valeur: "resolution_crises", label: "Résolution rapide de problèmes" },
      { valeur: "memorisation_detail", label: "Mémorisation et attention aux détails" },
    ],
  },
  contexte_vie: {
    texte: "Quelle est ta situation actuelle ?",
    options: [
      { valeur: "lycee", label: "Je suis au lycée" },
      { valeur: "etudiant_bac", label: "Étudiant(e) en licence / DUT" },
      { valeur: "etudiant_master", label: "Étudiant(e) en master / grande école" },
      { valeur: "actif_reconversion", label: "Actif(ve) en reconversion" },
      { valeur: "cherche_emploi", label: "Je cherche mon premier emploi" },
    ],
  },
  competences: {
    texte: "Dans quel domaine te sens-tu le plus compétent(e) ?",
    options: [
      { valeur: "tech_informatique", label: "Technique / informatique" },
      { valeur: "gestion_commerce", label: "Gestion / commerce" },
      { valeur: "science_recherche", label: "Sciences / recherche" },
      { valeur: "communication_arts", label: "Communication / arts" },
      { valeur: "aide_social", label: "Aide à la personne / social" },
    ],
  },
  intelligence_emotionnelle: {
    texte: "Comment gères-tu les relations avec les autres ?",
    options: [
      { valeur: "tres_sociable", label: "Je suis très à l'aise, très sociable" },
      { valeur: "plutot_sociable", label: "Plutôt sociable, j'aime travailler en groupe" },
      { valeur: "neutre", label: "Ça dépend de la situation" },
      { valeur: "prefer_seul", label: "Je préfère souvent travailler seul(e)" },
      { valeur: "introvert", label: "Je suis plutôt introverti(e)" },
    ],
  },
  personnalite: {
    texte: "Comment tes proches te décriraient-ils en un mot ?",
    options: [
      { valeur: "leader", label: "Leader — je prends toujours les devants" },
      { valeur: "creatif", label: "Créatif(ve) — j'ai toujours des idées" },
      { valeur: "analytique", label: "Analytique — je réfléchis avant d'agir" },
      { valeur: "bienveillant", label: "Bienveillant(e) — j'aide toujours" },
      { valeur: "determiné", label: "Déterminé(e) — je vais jusqu'au bout" },
    ],
  },
};

export function generateTargetedQuestions(
  missing: string[],
  detected: string[]
): Array<{ id: string; texte: string; type: string; options: Array<{ valeur: string; label: string }>; obligatoire: boolean; questionNumber: number; totalQuestions: number; progressPercent: number; module: string }> {
  const prioritized = [
    ...missing.filter((d) => DIMENSION_QUESTIONS[d]),
    ...detected.filter((d) => DIMENSION_QUESTIONS[d] && !missing.includes(d)).slice(0, 2),
  ].slice(0, 7);

  const salaryQ = {
    id: "targeted_salary",
    texte: "Quel salaire mensuel aimerais-tu atteindre dans 5 ans ?",
    type: "single_choice",
    options: [
      { valeur: "moins_500", label: "Moins de 500 $/mois" },
      { valeur: "500_1000", label: "500 – 1 000 $/mois" },
      { valeur: "1000_2000", label: "1 000 – 2 000 $/mois" },
      { valeur: "2000_plus", label: "Plus de 2 000 $/mois" },
      { valeur: "pas_important", label: "Le salaire n'est pas ma priorité" },
    ],
    obligatoire: false,
    module: "Objectifs",
  };

  const studyQ = {
    id: "targeted_studies",
    texte: "Es-tu prêt(e) à faire de longues études (5 ans ou plus) ?",
    type: "single_choice",
    options: [
      { valeur: "oui", label: "Oui, je vise les grandes études" },
      { valeur: "peut_etre", label: "Peut-être, si ça vaut le coup" },
      { valeur: "non_court", label: "Non, je préfère une formation courte" },
      { valeur: "deja_fini", label: "Mes études sont déjà finies" },
    ],
    obligatoire: false,
    module: "Contexte",
  };

  const allQuestions = [
    salaryQ,
    studyQ,
    ...prioritized.map((dim) => ({ id: `targeted_${dim}`, ...DIMENSION_QUESTIONS[dim]!, type: "single_choice", obligatoire: false, module: "Profil" })),
  ].slice(0, 8);

  return allQuestions.map((q, i) => ({
    ...q,
    questionNumber: i + 1,
    totalQuestions: allQuestions.length,
    progressPercent: Math.round(((i + 1) / allQuestions.length) * 100),
  }));
}

export function mergeTextAndAnswers(
  textAnalysis: TextAnalysisResult,
  answers: Record<string, string>
): Record<string, number> {
  const merged = { ...textAnalysis.dimensionScores };

  const answerBoosts: Record<string, Record<string, Record<string, number>>> = {
    targeted_objectifs: {
      entrepreneur: { objectifs: 3, valeurs: 1 },
      salarie_stable: { objectifs: 1, valeurs: 2 },
      impact_social: { valeurs: 3, intelligence_emotionnelle: 1 },
      revenus_eleves: { objectifs: 2 },
      expertise: { aptitudes_cognitives: 2, objectifs: 1 },
    },
    targeted_style_travail: {
      equipe: { intelligence_emotionnelle: 2, style_travail: 2 },
      seul: { style_travail: 2, aptitudes_cognitives: 1 },
      terrain: { style_travail: 3 },
      bureau: { aptitudes_cognitives: 1, style_travail: 1 },
      flexible: { style_travail: 2 },
    },
    targeted_valeurs: {
      utilite: { valeurs: 3, intelligence_emotionnelle: 1 },
      liberte: { valeurs: 3, objectifs: 1 },
      reussite: { objectifs: 2, valeurs: 1 },
      stabilite: { valeurs: 2 },
      innovation: { interets: 2, valeurs: 2 },
    },
    targeted_salary: {
      moins_500: {},
      "500_1000": {},
      "1000_2000": { objectifs: 1 },
      "2000_plus": { objectifs: 2 },
      pas_important: { valeurs: 2 },
    },
    targeted_studies: {
      oui: { aptitudes_cognitives: 1, objectifs: 1 },
      peut_etre: {},
      non_court: { style_travail: 1 },
      deja_fini: { contexte_vie: 2 },
    },
    targeted_interets: {
      creer_analyser: { interets: 2 },
      resoudre_problemes: { aptitudes_cognitives: 2 },
      aider_personnes: { intelligence_emotionnelle: 2, valeurs: 2 },
      comprendre_monde: { aptitudes_cognitives: 1, interets: 1 },
      construire_produire: { style_travail: 2 },
    },
    targeted_aptitudes_cognitives: {
      logique_analyse: { aptitudes_cognitives: 3 },
      redaction_expression: { aptitudes_cognitives: 1, interets: 1 },
      gestion_planification: { aptitudes_cognitives: 2, objectifs: 1 },
      resolution_crises: { aptitudes_cognitives: 2, personnalite: 1 },
      memorisation_detail: { aptitudes_cognitives: 2 },
    },
    targeted_intelligence_emotionnelle: {
      tres_sociable: { intelligence_emotionnelle: 3 },
      plutot_sociable: { intelligence_emotionnelle: 2 },
      neutre: { intelligence_emotionnelle: 1 },
      prefer_seul: { style_travail: 2 },
      introvert: { aptitudes_cognitives: 1 },
    },
    targeted_personnalite: {
      leader: { personnalite: 3, objectifs: 1 },
      creatif: { personnalite: 2, interets: 2 },
      analytique: { personnalite: 2, aptitudes_cognitives: 2 },
      bienveillant: { personnalite: 2, intelligence_emotionnelle: 2 },
      determiné: { personnalite: 2, objectifs: 1 },
    },
    targeted_competences: {
      tech_informatique: { competences: 3, interets: 1 },
      gestion_commerce: { competences: 2, objectifs: 1 },
      science_recherche: { competences: 2, aptitudes_cognitives: 1 },
      communication_arts: { competences: 2, interets: 1 },
      aide_social: { competences: 2, intelligence_emotionnelle: 1 },
    },
    targeted_contexte_vie: {
      lycee: { contexte_vie: 1 },
      etudiant_bac: { contexte_vie: 2 },
      etudiant_master: { contexte_vie: 3, aptitudes_cognitives: 1 },
      actif_reconversion: { contexte_vie: 2, competences: 1 },
      cherche_emploi: { contexte_vie: 1 },
    },
  };

  for (const [qId, answerVal] of Object.entries(answers)) {
    const boostMap = answerBoosts[qId];
    if (!boostMap) continue;
    const boosts = boostMap[answerVal];
    if (!boosts) continue;
    for (const [dim, boost] of Object.entries(boosts)) {
      merged[dim] = Math.min(10, (merged[dim] ?? 5) + boost);
    }
  }

  return merged;
}
