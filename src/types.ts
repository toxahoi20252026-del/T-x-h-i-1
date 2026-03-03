export interface DetailedScores {
  format: number;        // Hình thức (Max 1)
  scientific: number;    // Tính khoa học & thực tiễn (Max 1)
  novelty: number;       // Tính mới & sáng tạo (Max 3)
  applicability: number; // Khả năng áp dụng (Max 3)
  efficiency: number;    // Hiệu quả (Max 2)
}

export interface Initiative {
  id: string;
  title: string;
  author: string;
  unit: string;
  score: number;
  detailedScores?: DetailedScores;
  date: string;
  analysisResult: string;
}

export interface AppSettings {
  apiKey: string;
  model: string;
}

export type TabType = 'dashboard' | 'analysis' | 'repository' | 'settings';
