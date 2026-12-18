import { appendFile, mkdir, readFile } from 'fs/promises';
import { dirname } from 'path';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import { config } from '../config';

// Statistiques anonymes pour l'espace conseillers : jamais de prénom, de notes ni de texte libre
type Evenement =
  | { type: 'orientation'; date: string; serieBAC: string; domaines: string[]; filieres: string[] }
  | { type: 'choix'; date: string; filiereId: string }
  | { type: 'avis'; date: string; utile: boolean };

type NouvelEvenement =
  | Omit<Extract<Evenement, { type: 'orientation' }>, 'date'>
  | Omit<Extract<Evenement, { type: 'choix' }>, 'date'>
  | Omit<Extract<Evenement, { type: 'avis' }>, 'date'>;

const FIREBASE_APP_NAME = 'orienteme-stats';
const FIRESTORE_COLLECTION = 'orientemeDailyStats';

export interface Statistiques {
  orientations: number;
  choix: number;
  // Réponses à « Ces recommandations t'aident-elles ? »
  avisPositifs: number;
  avisNegatifs: number;
  parSerie: Record<string, number>;
  parDomaine: Record<string, number>;
  filieresRecommandees: Record<string, number>;
  filieresChoisies: Record<string, number>;
  parJour: Record<string, number>;
  depuis: string | null;
}

function statistiquesVides(): Statistiques {
  return {
    orientations: 0,
    choix: 0,
    avisPositifs: 0,
    avisNegatifs: 0,
    parSerie: {},
    parDomaine: {},
    filieresRecommandees: {},
    filieresChoisies: {},
    parJour: {},
    depuis: null,
  };
}

export function fusionnerStatistiques(a: Statistiques, b: Statistiques): Statistiques {
  const fusionnerCompteurs = (premier: Record<string, number>, second: Record<string, number>) =>
    Object.entries(second).reduce(
      (compteurs, [cle, valeur]) => {
        incrementer(compteurs, cle, valeur);
        return compteurs;
      },
      { ...premier }
    );

  return {
    orientations: a.orientations + b.orientations,
    choix: a.choix + b.choix,
    avisPositifs: a.avisPositifs + b.avisPositifs,
    avisNegatifs: a.avisNegatifs + b.avisNegatifs,
    parSerie: fusionnerCompteurs(a.parSerie, b.parSerie),
    parDomaine: fusionnerCompteurs(a.parDomaine, b.parDomaine),
    filieresRecommandees: fusionnerCompteurs(a.filieresRecommandees, b.filieresRecommandees),
    filieresChoisies: fusionnerCompteurs(a.filieresChoisies, b.filieresChoisies),
    parJour: fusionnerCompteurs(a.parJour, b.parJour),
    depuis: a.depuis && b.depuis ? (a.depuis < b.depuis ? a.depuis : b.depuis) : a.depuis ?? b.depuis,
  };
}

function firestore(): Firestore | undefined {
  if (!config.firebaseServiceAccountJson) return undefined;

  let credentials: unknown;
  try {
    credentials = JSON.parse(config.firebaseServiceAccountJson);
  } catch {
    throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON doit contenir le JSON du compte de service Firebase.');
  }
  if (!credentials || typeof credentials !== 'object') {
    throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON doit contenir le JSON du compte de service Firebase.');
  }

  const account = credentials as Record<string, unknown>;
  if (
    typeof account.project_id !== 'string' ||
    typeof account.client_email !== 'string' ||
    typeof account.private_key !== 'string'
  ) {
    throw new Error('Le compte de service Firebase doit contenir project_id, client_email et private_key.');
  }

  const app = getApps().find((candidate) => candidate.name === FIREBASE_APP_NAME)
    ?? initializeApp({
      credential: cert({
        projectId: account.project_id,
        clientEmail: account.client_email,
        privateKey: account.private_key,
      }),
    }, FIREBASE_APP_NAME);
  return getFirestore(app);
}

function evenementDate(evenement: NouvelEvenement, date: string): Evenement {
  return { ...evenement, date };
}

// L'enregistrement ne doit jamais faire échouer la requête de l'étudiant
export async function enregistrer(evenement: NouvelEvenement): Promise<void> {
  try {
    const db = firestore();
    if (db) {
      const date = new Date().toISOString();
      const jour = date.slice(0, 10);
      const reference = db.collection(FIRESTORE_COLLECTION).doc(jour);
      await db.runTransaction(async (transaction) => {
        const document = await transaction.get(reference);
        const statistiquesDuJour = document.exists
          ? (document.data() as Statistiques)
          : statistiquesVides();
        const increment = agreger([evenementDate(evenement, date)]);
        transaction.set(reference, {
          date: jour,
          ...fusionnerStatistiques(statistiquesDuJour, increment),
        });
      });
      return;
    }

    await mkdir(dirname(config.statsFile), { recursive: true });
    const ligne = JSON.stringify({ ...evenement, date: new Date().toISOString() });
    await appendFile(config.statsFile, `${ligne}\n`, 'utf-8');
  } catch (error) {
    console.warn('⚠️  Statistiques non enregistrées :', error instanceof Error ? error.message : error);
  }
}

function incrementer(compteur: Record<string, number>, cle: string, valeur = 1) {
  compteur[cle] = (compteur[cle] ?? 0) + valeur;
}

export function agreger(evenements: Evenement[]): Statistiques {
  const stats = statistiquesVides();
  stats.depuis = evenements[0]?.date ?? null;

  for (const e of evenements) {
    if (e.type === 'orientation') {
      stats.orientations++;
      incrementer(stats.parSerie, e.serieBAC);
      incrementer(stats.parJour, e.date.slice(0, 10));
      e.domaines.forEach((d) => incrementer(stats.parDomaine, d));
      e.filieres.forEach((f) => incrementer(stats.filieresRecommandees, f));
    } else if (e.type === 'choix') {
      stats.choix++;
      incrementer(stats.filieresChoisies, e.filiereId);
    } else if (e.utile) {
      stats.avisPositifs++;
    } else {
      stats.avisNegatifs++;
    }
  }
  return stats;
}

export async function lireStatistiques(): Promise<Statistiques> {
  const db = firestore();
  if (db) {
    const documents = await db.collection(FIRESTORE_COLLECTION).orderBy('date').get();
    return documents.docs.reduce((stats, document) => {
      const dailyStats = document.data() as Statistiques;
      return fusionnerStatistiques(stats, dailyStats);
    }, statistiquesVides());
  }

  let contenu = '';
  try {
    contenu = await readFile(config.statsFile, 'utf-8');
  } catch {
    // Pas encore de fichier : aucune orientation enregistrée
  }

  const evenements: Evenement[] = [];
  for (const ligne of contenu.split('\n')) {
    if (!ligne.trim()) continue;
    try {
      evenements.push(JSON.parse(ligne));
    } catch {
      // Ligne corrompue (écriture interrompue) : ignorée
    }
  }
  return agreger(evenements);
}
