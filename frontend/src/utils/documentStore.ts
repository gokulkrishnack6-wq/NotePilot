export interface StudyDocument {
  id: string;
  title: string;
  fileName: string;
  fileType: 'pdf' | 'txt' | 'note';
  fileSize: string;
  pageCount: number;
  content: string;
  updatedAt: string;
  tag?: string;
}

const STORAGE_KEY = 'notepilot_documents_v1';

const SAMPLE_DOCUMENTS: StudyDocument[] = [
  {
    id: 'sample-cellular-respiration',
    title: 'Cellular Respiration & ATP Synthesis',
    fileName: 'bio101-cellular-respiration.pdf',
    fileType: 'pdf',
    fileSize: '2.4 MB',
    pageCount: 14,
    tag: 'Biology',
    updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 3).toISOString(),
    content: `Cellular Respiration Overview

Cellular respiration is the set of metabolic reactions and processes that take place in the cells of organisms to convert biochemical energy from nutrients into adenosine triphosphate (ATP), and then release waste products.

1. Glycolysis (Cytoplasm)
Glycolysis breaks down one 6-carbon glucose molecule into two 3-carbon pyruvate molecules. It occurs in the cytoplasm and does not require oxygen (anaerobic). Net yield per glucose: 2 ATP and 2 NADH.

2. Pyruvate Oxidation & Citric Acid Cycle (Mitochondrial Matrix)
Pyruvate is converted into Acetyl-CoA, releasing CO2 and producing NADH. Acetyl-CoA enters the Citric Acid (Krebs) Cycle, which completes the oxidation of glucose to CO2. Net yield per glucose (2 turns): 2 ATP, 6 NADH, and 2 FADH2.

3. Oxidative Phosphorylation (Inner Mitochondrial Membrane)
Electrons carried by NADH and FADH2 pass through the electron transport chain (ETC), pumping protons (H+) into the intermembrane space to establish an electrochemical gradient. ATP synthase uses this proton motive force (chemiosmosis) to synthesize approximately 28-32 ATP. Oxygen acts as the final electron acceptor, combining with protons and electrons to form water (H2O).

Total Theoretical Yield: ~30-32 ATP per glucose molecule in eukaryotic cells.`,
  },
  {
    id: 'sample-linear-algebra',
    title: 'Eigenvalues, Eigenvectors & Matrix Diagonalization',
    fileName: 'math204-linear-algebra-ch6.pdf',
    fileType: 'pdf',
    fileSize: '1.8 MB',
    pageCount: 9,
    tag: 'Mathematics',
    updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
    content: `Eigenvalues and Eigenvectors

For a square n x n matrix A, a nonzero vector v is an eigenvector of A if multiplying A by v only scales v by a scalar factor lambda:
A * v = lambda * v

The scalar lambda is called the eigenvalue corresponding to v.

Finding Eigenvalues (Characteristic Equation):
det(A - lambda * I) = 0

Properties:
- The sum of the eigenvalues (with algebraic multiplicity) equals the trace of A (sum of diagonal entries).
- The product of the eigenvalues equals the determinant of A.
- A matrix is invertible if and only if 0 is not an eigenvalue.
- Symmetric real matrices always have real eigenvalues and orthogonal eigenvectors for distinct eigenvalues.

Diagonalization:
A square matrix A is diagonalizable if there exists an invertible matrix P and a diagonal matrix D such that A = P * D * P^(-1), where columns of P are eigenvectors and diagonal entries of D are the matching eigenvalues.`,
  },
  {
    id: 'sample-operating-systems',
    title: 'OS Scheduling Algorithms & Deadlocks',
    fileName: 'cs302-os-scheduling-notes.txt',
    fileType: 'txt',
    fileSize: '640 KB',
    pageCount: 6,
    tag: 'Computer Science',
    updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 48).toISOString(),
    content: `CPU Scheduling & Deadlock Fundamentals

CPU Scheduling Criteria:
- CPU Utilization: keep the CPU as busy as possible.
- Throughput: number of processes completed per unit time.
- Turnaround Time: total time from submission to completion.
- Waiting Time: time spent waiting in the ready queue.
- Response Time: time from submission until the first response is produced.

Common Algorithms:
1. First-Come, First-Served (FCFS): non-preemptive, simple, prone to the convoy effect.
2. Shortest Job First (SJF): optimal average waiting time, risks starvation for long jobs.
3. Round Robin (RR): preemptive with a fixed time quantum q; fair for time-sharing systems.
4. Priority Scheduling: executes highest priority first; aging prevents starvation.

Deadlock — Four Necessary Coffman Conditions:
1. Mutual Exclusion
2. Hold and Wait
3. No Preemption
4. Circular Wait

Breaking any one condition prevents deadlocks.`,
  },
];

export const formatFileSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

export const formatRelativeTime = (iso: string): string => {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
};

export const loadDocuments = (): StudyDocument[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(SAMPLE_DOCUMENTS));
      return SAMPLE_DOCUMENTS;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : SAMPLE_DOCUMENTS;
  } catch {
    return SAMPLE_DOCUMENTS;
  }
};

export const saveDocuments = (docs: StudyDocument[]): void => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(docs));
  } catch (err) {
    console.warn('Could not persist documents to localStorage:', err);
  }
};

export const addDocument = (doc: StudyDocument): StudyDocument[] => {
  const existing = loadDocuments();
  const next = [doc, ...existing];
  saveDocuments(next);
  return next;
};

export const deleteDocumentById = (id: string): StudyDocument[] => {
  const existing = loadDocuments();
  const next = existing.filter((d) => d.id !== id);
  saveDocuments(next);
  return next;
};

export const getDocumentById = (id: string): StudyDocument | undefined => {
  return loadDocuments().find((d) => d.id === id);
};

export const extractTextFromFile = async (file: File): Promise<{ text: string; pageCount: number }> => {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.txt') || lower.endsWith('.md')) {
    const text = await file.text();
    return { text, pageCount: Math.max(1, Math.ceil(text.length / 2200)) };
  }

  // Try client-side PDF extraction using pdfjs-dist; fall back cleanly if worker is unavailable
  try {
    const pdfjsLib = await import('pdfjs-dist');
    pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    let fullText = '';
    const maxPages = Math.min(pdf.numPages, 40);
    for (let i = 1; i <= maxPages; i++) {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      const pageText = textContent.items
        .map((item) => ('str' in item ? item.str : ''))
        .join(' ');
      fullText += `\n--- Page ${i} ---\n${pageText}\n`;
    }
    if (fullText.trim().length > 0) {
      return { text: fullText.trim(), pageCount: pdf.numPages };
    }
  } catch (err) {
    console.warn('PDF text extraction fallback used:', err);
  }

  return {
    text: `Uploaded document: ${file.name}\n\n(Text could not be automatically extracted in the browser. You can paste specific excerpts into the Study Workspace or ask NotePilot AI questions directly.)`,
    pageCount: 1,
  };
};
