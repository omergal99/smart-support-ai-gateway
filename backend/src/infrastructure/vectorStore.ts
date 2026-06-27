import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters';

const __dirname = dirname(fileURLToPath(import.meta.url));
const KNOWLEDGE_BASE_PATH = join(__dirname, '../data/knowledge-base.txt');

interface StoredDocument {
  content: string;
  vector: number[];
}

let documents: StoredDocument[] | null = null;

function hashToVector(text: string, dimensions = 64): number[] {
  const vector = new Array(dimensions).fill(0);
  const normalized = text.toLowerCase();

  for (let i = 0; i < normalized.length; i++) {
    const charCode = normalized.charCodeAt(i);
    vector[i % dimensions] += charCode / 255;
  }

  const magnitude = Math.sqrt(vector.reduce((sum, v) => sum + v * v, 0)) || 1;
  return vector.map((v) => v / magnitude);
}

function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
  }
  return dot;
}

async function loadDocuments(): Promise<StoredDocument[]> {
  const raw = readFileSync(KNOWLEDGE_BASE_PATH, 'utf-8');
  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: 400,
    chunkOverlap: 50,
    separators: ['\n## ', '\n\n', '\n', ' '],
  });

  const sections = raw.split('\n## ').map((section, index) => {
    const content = index === 0 ? section : `## ${section}`;
    return content.trim();
  });

  const stored: StoredDocument[] = [];
  for (const section of sections) {
    if (!section) continue;
    const chunks = await splitter.splitText(section);
    for (const chunk of chunks) {
      stored.push({ content: chunk, vector: hashToVector(chunk) });
    }
  }

  return stored;
}

async function ensureLoaded(): Promise<StoredDocument[]> {
  if (!documents) {
    documents = await loadDocuments();
  }
  return documents;
}

export async function searchKnowledgeBase(
  query: string,
  k = 3,
): Promise<Array<{ content: string; score: number }>> {
  const store = await ensureLoaded();
  const queryVector = hashToVector(query);

  const ranked = store
    .map((doc) => ({
      content: doc.content,
      score: cosineSimilarity(queryVector, doc.vector),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, k);

  return ranked;
}

export function resetVectorStore(): void {
  documents = null;
}

export async function getDocumentCount(): Promise<number> {
  const store = await ensureLoaded();
  return store.length;
}
