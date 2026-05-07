/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useCallback } from 'react';
import { Camera, RefreshCw, Search, TrendingDown, TrendingUp, Star, ExternalLink, ShoppingCart, AlertCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area } from 'recharts';
import { analyzeProductImage, preAnalyzeImage } from './services/geminiService';
import { ProductAnalysis, PreAnalysisResult } from './types';
import { Logo } from './components/Logo';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export default function App() {
  const [image, setImage] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [results, setResults] = useState<ProductAnalysis | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [currency, setCurrency] = useState<'BRL' | 'USD' | 'EUR'>('BRL');
  const [selectedSites, setSelectedSites] = useState<string[]>(['all']);
  const [preference, setPreference] = useState<string>('ai');
  const [processingOptions, setProcessingOptions] = useState({
    lighting: false,
    noise: false,
    contrast: false
  });
  const [preAnalysis, setPreAnalysis] = useState<PreAnalysisResult | null>(null);
  const [isPreAnalyzing, setIsPreAnalyzing] = useState(false);
  const [selectedItem, setSelectedItem] = useState<string | null>(null);
  
  const rates = {
    BRL: 1,
    USD: 0.18, // 1 BRL = 0.18 USD
    EUR: 0.17, // 1 BRL = 0.17 EUR
  };

  const FAMOUS_SITES = [
    { id: 'mercadolivre', name: 'Mercado Livre', logo: 'https://cdn.worldvectorlogo.com/logos/mercado-livre.svg' },
    { id: 'amazon', name: 'Amazon', logo: 'https://cdn.worldvectorlogo.com/logos/amazon-icon-1.svg' },
    { id: 'magalu', name: 'Magalu', logo: 'https://cdn.worldvectorlogo.com/logos/magazine-luiza.svg' },
    { id: 'casasbahia', name: 'Casas Bahia', logo: 'https://cdn.worldvectorlogo.com/logos/casas-bahia.svg' },
    { id: 'americanas', name: 'Americanas', logo: 'https://cdn.worldvectorlogo.com/logos/americanas-1.svg' },
    { id: 'kabum', name: 'Kabum', logo: 'https://cdn.worldvectorlogo.com/logos/kabum.svg' },
    { id: 'shopee', name: 'Shopee', logo: 'https://cdn.worldvectorlogo.com/logos/shopee-1.svg' },
  ];

  const PREFERENCES = [
    { id: 'ai', name: 'Versão IA', description: 'Equilíbrio inteligente' },
    { id: 'cheapest', name: 'Mais Barato', description: 'Menor preço' },
    { id: 'quality', name: 'Melhor Qualidade', description: 'Marcas premium' },
    { id: 'expensive', name: 'Mais Caro', description: 'Produtos de luxo' },
    { id: 'intermediate', name: 'Intermediário', description: 'Custo-benefício' },
    { id: 'rated', name: 'Mais Bem Avaliado', description: 'Favoritos do público' },
  ];

  const PROCESSING_LABELS = [
    { id: 'lighting', name: 'Correção de Iluminação' },
    { id: 'noise', name: 'Redução de Ruído' },
    { id: 'contrast', name: 'Ajuste de Contraste' },
  ];

  const toggleSite = (siteId: string) => {
    if (siteId === 'all') {
      setSelectedSites(['all']);
      return;
    }

    setSelectedSites(prev => {
      const withoutAll = prev.filter(s => s !== 'all');
      if (withoutAll.includes(siteId)) {
        const next = withoutAll.filter(s => s !== siteId);
        return next.length === 0 ? ['all'] : next;
      } else {
        return [...withoutAll, siteId];
      }
    });
  };

  const formatPrice = (value: number) => {
    const converted = value * rates[currency];
    return converted.toLocaleString(currency === 'BRL' ? 'pt-BR' : 'en-US', {
      style: 'currency',
      currency: currency,
    });
  };

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const startCamera = async () => {
    try {
      setIsCameraActive(true);
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: 'environment' } 
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      console.error("Error accessing camera:", err);
      setError("Não foi possível acessar a câmera. Verifique as permissões.");
      setIsCameraActive(false);
    }
  };

  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach(track => track.stop());
      setIsCameraActive(false);
    }
  };

  const capturePhoto = async () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg');
        setImage(dataUrl);
        stopCamera();
        
        // Start pre-analysis
        setIsPreAnalyzing(true);
        try {
          const result = await preAnalyzeImage(dataUrl);
          setPreAnalysis(result);
          setProcessingOptions(result.suggestedProcessing);
          if (result.detectedItems.length === 1) {
            setSelectedItem(result.detectedItems[0]);
          }
        } catch (err) {
          console.error("Pre-analysis error:", err);
        } finally {
          setIsPreAnalyzing(false);
        }
      }
    }
  };

  const handleAnalyze = async () => {
    if (!image) return;
    
    setIsAnalyzing(true);
    setError(null);
    try {
      const analysis = await analyzeProductImage(image, selectedSites, preference, selectedItem);
      setResults(analysis);
    } catch (err) {
      console.error("Analysis error:", err);
      setError("Erro ao analisar o produto. Tente novamente.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const reset = () => {
    setImage(null);
    setResults(null);
    setError(null);
    setIsCameraActive(false);
    setPreAnalysis(null);
    setSelectedItem(null);
    setProcessingOptions({ lighting: false, noise: false, contrast: false });
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-12">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Logo className="w-9 h-9" />
            <h1 className="text-xl font-bold tracking-tight text-slate-900">ScanWise</h1>
          </div>
          <div className="flex items-center gap-4">
            <select 
              value={currency}
              onChange={(e) => setCurrency(e.target.value as any)}
              className="bg-slate-100 border-none rounded-lg px-2 py-1 text-sm font-bold text-slate-700 focus:ring-2 focus:ring-indigo-500 outline-none cursor-pointer"
            >
              <option value="BRL">R$ BRL</option>
              <option value="USD">$ USD</option>
              <option value="EUR">€ EUR</option>
            </select>
            {image && (
              <button 
                onClick={reset}
                className="text-sm font-medium text-slate-500 hover:text-slate-900 flex items-center gap-1 transition-colors"
              >
                <RefreshCw className="w-4 h-4" />
                Recomeçar
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 mt-8">
        <AnimatePresence mode="wait">
          {!image && !isCameraActive ? (
            <motion.div 
              key="start"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="flex flex-col items-center justify-center py-20 text-center"
            >
              <div className="w-24 h-24 bg-indigo-100 rounded-full flex items-center justify-center mb-6">
                <Camera className="text-indigo-600 w-10 h-10" />
              </div>
              <h2 className="text-3xl font-bold text-slate-900 mb-4">Descubra o melhor preço</h2>
              <p className="text-slate-600 max-w-md mb-10 text-lg">
                Tire uma foto de qualquer produto para ver avaliações, comparar preços e prever tendências.
              </p>
              <button 
                onClick={startCamera}
                className="bg-indigo-600 hover:bg-indigo-700 text-white px-8 py-4 rounded-2xl font-semibold text-lg shadow-lg shadow-indigo-200 transition-all active:scale-95 flex items-center gap-3"
              >
                <Camera className="w-6 h-6" />
                Tirar Foto do Produto
              </button>
            </motion.div>
          ) : isCameraActive ? (
            <motion.div 
              key="camera"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="relative rounded-3xl overflow-hidden bg-black aspect-[3/4] max-w-md mx-auto shadow-2xl"
            >
              <video 
                ref={videoRef} 
                autoPlay 
                playsInline 
                className="w-full h-full object-cover"
              />
              <div className="absolute bottom-8 left-0 right-0 flex justify-center items-center gap-8">
                <button 
                  onClick={stopCamera}
                  className="w-12 h-12 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center text-white"
                >
                  <RefreshCw className="w-6 h-6" />
                </button>
                <button 
                  onClick={capturePhoto}
                  className="w-20 h-20 rounded-full border-4 border-white flex items-center justify-center p-1"
                >
                  <div className="w-full h-full rounded-full bg-white" />
                </button>
                <div className="w-12 h-12" /> {/* Spacer */}
              </div>
            </motion.div>
          ) : (
            <motion.div 
              key="preview"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="space-y-8"
            >
              {/* Image Preview & Analysis Button */}
              <div className="flex flex-col md:flex-row gap-8 items-start">
                <div className="w-full md:w-1/3 relative group">
                  <div className={cn(
                    "aspect-[3/4] rounded-3xl overflow-hidden shadow-xl border-4 border-white transition-all duration-500",
                    processingOptions.lighting && "brightness-110",
                    processingOptions.contrast && "contrast-125",
                    processingOptions.noise && "blur-[0.3px]"
                  )}>
                    <img 
                      src={image!} 
                      alt="Captured product" 
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                    
                    {/* Simulated Background Removal / Deskewing Overlay */}
                    <AnimatePresence>
                      {isPreAnalyzing && (
                        <motion.div 
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          className="absolute inset-0 bg-indigo-600/20 backdrop-blur-[2px] flex flex-col items-center justify-center text-white p-4 text-center"
                        >
                          <div className="w-12 h-12 border-4 border-white border-t-transparent rounded-full animate-spin mb-4" />
                          <p className="font-bold text-sm">Detectando bordas e corrigindo inclinação...</p>
                          <p className="text-[10px] mt-1 opacity-80">Removendo fundo e otimizando imagem</p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Photo Quality Feedback */}
                  {preAnalysis && (
                    <motion.div 
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={cn(
                        "mt-4 p-3 rounded-2xl border text-sm flex items-start gap-2",
                        preAnalysis.quality.needsRetake 
                          ? "bg-amber-50 border-amber-100 text-amber-800" 
                          : "bg-emerald-50 border-emerald-100 text-emerald-800"
                      )}
                    >
                      <AlertCircle className={cn(
                        "w-4 h-4 mt-0.5 shrink-0",
                        preAnalysis.quality.needsRetake ? "text-amber-500" : "text-emerald-500"
                      )} />
                      <div>
                        <p className="font-bold">Qualidade: {preAnalysis.quality.score}/10</p>
                        <p className="text-xs opacity-90">{preAnalysis.quality.feedback}</p>
                        {preAnalysis.quality.needsRetake && (
                          <button 
                            onClick={reset}
                            className="mt-2 text-xs font-bold underline underline-offset-2"
                          >
                            Tirar outra foto
                          </button>
                        )}
                      </div>
                    </motion.div>
                  )}
                </div>
                
                <div className="flex-1 space-y-6 py-4">
                  {!results && !isAnalyzing && (
                    <div className="space-y-6">
                      <div className="space-y-4">
                        <h2 className="text-2xl font-bold text-slate-900">Produto capturado!</h2>
                        <p className="text-slate-600">
                          Escolha onde deseja buscar ou use nossa IA para varrer toda a internet brasileira.
                        </p>
                      </div>

                      {/* Multiple Items Selection */}
                      {preAnalysis && preAnalysis.detectedItems.length > 1 && (
                        <div className="space-y-3">
                          <label className="text-sm font-bold text-slate-500 uppercase tracking-wider">Qual item deseja analisar?</label>
                          <div className="flex flex-wrap gap-2">
                            {preAnalysis.detectedItems.map((item, idx) => (
                              <button
                                key={idx}
                                onClick={() => setSelectedItem(item)}
                                className={cn(
                                  "px-4 py-2 rounded-xl text-sm font-bold transition-all border-2",
                                  selectedItem === item
                                    ? "bg-indigo-600 border-indigo-600 text-white shadow-md shadow-indigo-100"
                                    : "bg-white border-slate-200 text-slate-600 hover:border-indigo-300"
                                )}
                              >
                                {item}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Image Processing Tab */}
                      <div className="space-y-3">
                        <label className="text-sm font-bold text-slate-500 uppercase tracking-wider">Processamento da Imagem</label>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          {PROCESSING_LABELS.map((opt) => (
                            <button
                              key={opt.id}
                              onClick={() => setProcessingOptions(prev => ({
                                ...prev,
                                [opt.id]: !prev[opt.id as keyof typeof prev]
                              }))}
                              className={cn(
                                "flex items-center justify-between p-3 rounded-xl transition-all border-2",
                                processingOptions[opt.id as keyof typeof processingOptions]
                                  ? "bg-indigo-50 border-indigo-600 shadow-sm"
                                  : "bg-white border-slate-200 hover:border-indigo-300"
                              )}
                            >
                              <span className={cn(
                                "text-xs font-bold",
                                processingOptions[opt.id as keyof typeof processingOptions] ? "text-indigo-700" : "text-slate-700"
                              )}>
                                {opt.name}
                              </span>
                              <div className={cn(
                                "w-4 h-4 rounded-full border-2 flex items-center justify-center transition-colors",
                                processingOptions[opt.id as keyof typeof processingOptions] ? "bg-indigo-600 border-indigo-600" : "border-slate-300"
                              )}>
                                {processingOptions[opt.id as keyof typeof processingOptions] && (
                                  <div className="w-1.5 h-1.5 bg-white rounded-full" />
                                )}
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Site Filter Tab */}
                      <div className="space-y-3">
                        <label className="text-sm font-bold text-slate-500 uppercase tracking-wider">Lojas para Buscar</label>
                        <div className="flex flex-wrap gap-2">
                          <button
                            onClick={() => toggleSite('all')}
                            className={cn(
                              "px-4 py-2 rounded-xl text-sm font-bold transition-all border-2",
                              selectedSites.includes('all')
                                ? "bg-indigo-600 border-indigo-600 text-white shadow-md shadow-indigo-100"
                                : "bg-white border-slate-200 text-slate-600 hover:border-indigo-300"
                            )}
                          >
                            Todos os sites (IA)
                          </button>
                          {FAMOUS_SITES.map((site) => (
                            <button
                              key={site.id}
                              onClick={() => toggleSite(site.id)}
                              className={cn(
                                "flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-bold transition-all border-2",
                                selectedSites.includes(site.id)
                                  ? "bg-indigo-50 border-indigo-600 text-indigo-700 shadow-sm"
                                  : "bg-white border-slate-200 text-slate-600 hover:border-indigo-300"
                              )}
                            >
                              <img 
                                src={site.logo} 
                                alt={site.name} 
                                className="w-5 h-5 object-contain"
                                referrerPolicy="no-referrer"
                              />
                              <span className="hidden sm:inline">{site.name}</span>
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Preference Filter Tab */}
                      <div className="space-y-3">
                        <label className="text-sm font-bold text-slate-500 uppercase tracking-wider">Sua Preferência</label>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                          {PREFERENCES.map((pref) => (
                            <button
                              key={pref.id}
                              onClick={() => setPreference(pref.id)}
                              className={cn(
                                "flex flex-col items-start p-3 rounded-xl text-left transition-all border-2",
                                preference === pref.id
                                  ? "bg-indigo-50 border-indigo-600 shadow-sm"
                                  : "bg-white border-slate-200 hover:border-indigo-300"
                              )}
                            >
                              <span className={cn(
                                "text-sm font-bold",
                                preference === pref.id ? "text-indigo-700" : "text-slate-700"
                              )}>
                                {pref.name}
                              </span>
                              <span className="text-[10px] text-slate-400 font-medium leading-tight">
                                {pref.description}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>

                      <button 
                        onClick={handleAnalyze}
                        className="w-full bg-indigo-600 hover:bg-indigo-700 text-white py-4 rounded-2xl font-semibold text-lg shadow-lg shadow-indigo-100 transition-all flex items-center justify-center gap-3"
                      >
                        <Search className="w-6 h-6" />
                        Analisar Produto
                      </button>
                    </div>
                  )}

                  {isAnalyzing && (
                    <div className="space-y-6 py-8">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
                        <div>
                          <h3 className="text-xl font-bold text-slate-900">Analisando...</h3>
                          <p className="text-slate-500">Identificando produto e buscando preços</p>
                        </div>
                      </div>
                      <div className="space-y-3">
                        <div className="h-2 w-full bg-slate-200 rounded-full overflow-hidden">
                          <motion.div 
                            initial={{ width: "0%" }}
                            animate={{ width: "100%" }}
                            transition={{ duration: 5, ease: "linear" }}
                            className="h-full bg-indigo-600"
                          />
                        </div>
                        <p className="text-xs text-slate-400 uppercase tracking-widest font-bold">Processando dados do mercado</p>
                      </div>
                    </div>
                  )}

                  {error && (
                    <div className="p-4 bg-red-50 border border-red-100 rounded-2xl flex items-start gap-3 text-red-700">
                      <AlertCircle className="w-5 h-5 mt-0.5 shrink-0" />
                      <p>{error}</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Results Section */}
              {results && (
                <motion.div 
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-8"
                >
                  {/* Product Info Card */}
                  <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-200">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
                      <div>
                        <h2 className="text-3xl font-bold text-slate-900">{results.productName}</h2>
                        <p className="text-slate-500 mt-1">{results.description}</p>
                      </div>
                      <div className="flex items-center gap-2 bg-amber-50 px-4 py-2 rounded-full border border-amber-100">
                        <Star className="w-5 h-5 text-amber-500 fill-amber-500" />
                        <span className="font-bold text-amber-700 text-lg">{results.averageRating.toFixed(1)}</span>
                        <span className="text-amber-600/60 text-sm">/ 5.0</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                      <div className="bg-slate-50 p-6 rounded-2xl border border-slate-100">
                        <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Melhor Preço</p>
                        <p className="text-3xl font-bold text-indigo-600">{formatPrice(results.bestPrice)}</p>
                      </div>
                      <div className="bg-slate-50 p-6 rounded-2xl border border-slate-100">
                        <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Tendência</p>
                        <div className="flex items-center gap-2">
                          {results.trendDirection === 'down' ? (
                            <TrendingDown className="w-6 h-6 text-emerald-500" />
                          ) : results.trendDirection === 'up' ? (
                            <TrendingUp className="w-6 h-6 text-rose-500" />
                          ) : (
                            <RefreshCw className="w-6 h-6 text-slate-400" />
                          )}
                          <p className={cn(
                            "text-2xl font-bold",
                            results.trendDirection === 'down' ? "text-emerald-600" : 
                            results.trendDirection === 'up' ? "text-rose-600" : "text-slate-600"
                          )}>
                            {results.trendPercentage}% {results.trendDirection === 'down' ? 'Queda' : results.trendDirection === 'up' ? 'Alta' : 'Estável'}
                          </p>
                        </div>
                      </div>
                      <div className="bg-indigo-600 p-6 rounded-2xl shadow-lg shadow-indigo-100 text-white">
                        <p className="text-xs font-bold text-indigo-200 uppercase tracking-wider mb-1">Recomendação</p>
                        <p className="text-xl font-bold mb-1">{results.recommendation.storeName}</p>
                        <p className="text-xs text-indigo-100 leading-tight">{results.recommendation.reason}</p>
                      </div>
                    </div>
                  </div>

                  {/* Chart and Stores Grid */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                    {/* Price History Chart */}
                    <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-200">
                      <h3 className="text-xl font-bold text-slate-900 mb-6">Variação de Preço (6 meses)</h3>
                      <div className="h-[300px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart data={results.priceHistory}>
                            <defs>
                              <linearGradient id="colorPrice" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.1}/>
                                <stop offset="95%" stopColor="#4f46e5" stopOpacity={0}/>
                              </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                            <XAxis 
                              dataKey="date" 
                              axisLine={false} 
                              tickLine={false} 
                              tick={{ fill: '#94a3b8', fontSize: 12 }}
                              dy={10}
                            />
                            <YAxis 
                              axisLine={false} 
                              tickLine={false} 
                              tick={{ fill: '#94a3b8', fontSize: 12 }}
                              tickFormatter={(value) => formatPrice(value)}
                            />
                            <Tooltip 
                              contentStyle={{ 
                                borderRadius: '16px', 
                                border: 'none', 
                                boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)',
                                padding: '12px'
                              }}
                              formatter={(value: number) => [formatPrice(value), 'Preço']}
                            />
                            <Area 
                              type="monotone" 
                              dataKey="price" 
                              stroke="#4f46e5" 
                              strokeWidth={3}
                              fillOpacity={1} 
                              fill="url(#colorPrice)" 
                            />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                      <div className="mt-4 flex items-center justify-between text-sm text-slate-500">
                        <p>Preço tende a <span className={cn(
                          "font-bold",
                          results.trendDirection === 'down' ? "text-emerald-600" : "text-rose-600"
                        )}>{results.trendDirection === 'down' ? 'cair' : 'subir'}</span> nos próximos meses.</p>
                        <p className="font-mono text-xs font-bold bg-slate-100 px-2 py-1 rounded">ESTIMATIVA IA</p>
                      </div>
                    </div>

                    {/* Stores List */}
                    <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-200">
                      <h3 className="text-xl font-bold text-slate-900 mb-6">Onde Comprar</h3>
                      <div className="space-y-4">
                        {results.stores.map((store, idx) => (
                          <div 
                            key={idx}
                            className="flex items-center justify-between p-4 rounded-2xl border border-slate-100 hover:border-indigo-200 hover:bg-indigo-50/30 transition-all group"
                          >
                            <div className="flex items-center gap-4">
                              <div className="w-10 h-10 bg-slate-100 rounded-xl flex items-center justify-center group-hover:bg-white transition-colors">
                                <ShoppingCart className="w-5 h-5 text-slate-400 group-hover:text-indigo-600" />
                              </div>
                              <div>
                                <p className="font-bold text-slate-900">{store.storeName}</p>
                                <div className="flex items-center gap-1">
                                  <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                                  <span className="text-xs font-bold text-slate-500">{store.rating.toFixed(1)}</span>
                                </div>
                              </div>
                            </div>
                            <div className="text-right">
                              <p className="text-lg font-bold text-slate-900">{formatPrice(store.price)}</p>
                              <a 
                                href={store.url} 
                                target="_blank" 
                                rel="noopener noreferrer"
                                className="text-xs font-bold text-indigo-600 flex items-center justify-end gap-1 hover:underline"
                              >
                                Ver Loja <ExternalLink className="w-3 h-3" />
                              </a>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Hidden Canvas for capture */}
      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
}
