export interface StorePrice {
  storeName: string;
  price: number;
  rating: number;
  url: string;
}

export interface PriceHistoryPoint {
  date: string;
  price: number;
}

export interface ProductAnalysis {
  productName: string;
  description: string;
  bestPrice: number;
  averageRating: number;
  stores: StorePrice[];
  priceHistory: PriceHistoryPoint[];
  trendPercentage: number;
  trendDirection: 'up' | 'down' | 'stable';
  recommendation: {
    storeName: string;
    reason: string;
  };
}

export interface PhotoQuality {
  score: number;
  feedback: string;
  needsRetake: boolean;
}

export interface PreAnalysisResult {
  quality: PhotoQuality;
  detectedItems: string[];
  suggestedProcessing: {
    lighting: boolean;
    noise: boolean;
    contrast: boolean;
  };
}
