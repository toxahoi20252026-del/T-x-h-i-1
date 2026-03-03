/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// EduReview AI - Chuyên gia thẩm định sáng kiến kinh nghiệm
import React, { useState, useEffect, useMemo } from 'react';
import { 
  LayoutDashboard, 
  ShieldCheck, 
  Database, 
  Settings, 
  GraduationCap, 
  CheckCircle, 
  Clock, 
  Star, 
  FileText,
  Wand2,
  Loader2,
  Search,
  User,
  Building2,
  Calendar,
  Upload,
  FileDown,
  File as FileIcon
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import * as mammoth from 'mammoth';
import * as pdfjs from 'pdfjs-dist';
import { 
  Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType, 
  Table, TableRow, TableCell, WidthType, BorderStyle, ShadingType 
} from 'docx';
import { saveAs } from 'file-saver';
import remarkGfm from 'remark-gfm';

// Set up PDF.js worker
pdfjs.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/pdf.worker.min.mjs`;
import { 
  PieChart, Pie, Cell, ResponsiveContainer, 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis
} from 'recharts';
import ReactMarkdown from 'react-markdown';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

import { Initiative, AppSettings, TabType, DetailedScores } from './types';
import { GeminiService } from './services/geminiService';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export default function App() {
  const [activeTab, setActiveTab] = useState<TabType>('dashboard');
  const [initiatives, setInitiatives] = useState<Initiative[]>([]);
  const [settings, setSettings] = useState<AppSettings>({
    apiKey: '',
    model: 'gemini-3-flash-preview'
  });
  
  // Analysis state
  const [skTitle, setSkTitle] = useState('');
  const [skAuthor, setSkAuthor] = useState('');
  const [skUnit, setSkUnit] = useState('');
  const [skContent, setSkContent] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isReadingFile, setIsReadingFile] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<string | null>(null);
  const [currentDetailedScores, setCurrentDetailedScores] = useState<DetailedScores | null>(null);
  
  // Chat state
  const [chatMessages, setChatMessages] = useState<{role: 'user' | 'ai', text: string}[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [isChatting, setIsChatting] = useState(false);

  // Load data from localStorage
  useEffect(() => {
    const savedData = localStorage.getItem('edureview_data');
    if (savedData) {
      const parsed = JSON.parse(savedData);
      setInitiatives(parsed.initiatives || []);
      setSettings(parsed.settings || { apiKey: '', model: 'gemini-1.5-flash' });
    }
  }, []);

  // Save data to localStorage
  useEffect(() => {
    localStorage.setItem('edureview_data', JSON.stringify({ initiatives, settings }));
  }, [initiatives, settings]);

  const stats = useMemo(() => {
    const total = initiatives.length;
    const passed = initiatives.filter(i => i.score >= 5).length; // 5/10 is passing
    const pending = 0;
    const avg = total > 0 ? (initiatives.reduce((acc, curr) => acc + curr.score, 0) / total).toFixed(1) : '0.0';
    
    return { total, passed, pending, avg };
  }, [initiatives]);

  const radarData = useMemo(() => {
    if (!currentDetailedScores) return [];
    return [
      { subject: 'Hình thức', A: currentDetailedScores.format, fullMark: 1 },
      { subject: 'Khoa học', A: currentDetailedScores.scientific, fullMark: 1 },
      { subject: 'Tính mới', A: currentDetailedScores.novelty, fullMark: 3 },
      { subject: 'Áp dụng', A: currentDetailedScores.applicability, fullMark: 3 },
      { subject: 'Hiệu quả', A: currentDetailedScores.efficiency, fullMark: 2 },
    ];
  }, [currentDetailedScores]);

  const chartData = useMemo(() => {
    const categories = [
      { name: 'Giỏi (8+)', value: initiatives.filter(i => i.score >= 8).length, color: '#10b981' },
      { name: 'Khá (6.5-7.9)', value: initiatives.filter(i => i.score >= 6.5 && i.score < 8).length, color: '#4A90E2' },
      { name: 'Đạt (5-6.4)', value: initiatives.filter(i => i.score >= 5 && i.score < 6.5).length, color: '#f59e0b' },
      { name: 'Không đạt (<5)', value: initiatives.filter(i => i.score < 5).length, color: '#ef4444' },
    ].filter(c => c.value > 0);

    // If no data, show some dummy for visual
    if (categories.length === 0) {
       return [{ name: 'Chưa có dữ liệu', value: 1, color: '#cbd5e1' }];
    }

    return categories;
  }, [initiatives]);

  const barData = useMemo(() => {
    // Group by date (last 7 entries)
    return initiatives.slice(0, 7).reverse().map(i => ({
      name: i.title.substring(0, 10) + '...',
      score: i.score
    }));
  }, [initiatives]);

  const parseScores = (text: string): { total: number, detailed: DetailedScores } => {
    const scoreBlock = text.match(/\[SCORES\]([\s\S]*?)\[\/SCORES\]/);
    if (!scoreBlock) return { total: 7, detailed: { format: 0.8, scientific: 0.8, novelty: 2, applicability: 2, efficiency: 1.4 } };

    const content = scoreBlock[1];
    const getVal = (regex: RegExp) => {
      const m = content.match(regex);
      return m ? parseFloat(m[1]) : 0;
    };

    const detailed: DetailedScores = {
      format: getVal(/Hình thức:\s*([\d.]+)/),
      scientific: getVal(/Khoa học:\s*([\d.]+)/),
      novelty: getVal(/Tính mới:\s*([\d.]+)/),
      applicability: getVal(/Áp dụng:\s*([\d.]+)/),
      efficiency: getVal(/Hiệu quả:\s*([\d.]+)/),
    };

    const total = getVal(/TỔNG ĐIỂM:\s*([\d.]+)/);
    return { total, detailed };
  };

  const handleRunAnalysis = async () => {
    if (!settings.apiKey) {
      alert('Vui lòng cấu hình API Key trong mục Cài đặt.');
      setActiveTab('settings');
      return;
    }
    if (!skTitle || !skContent) {
      alert('Vui lòng nhập tiêu đề và nội dung sáng kiến.');
      return;
    }

    setIsAnalyzing(true);
    setAnalysisResult(null);
    setCurrentDetailedScores(null);

    try {
      const service = new GeminiService(settings.apiKey);
      
      // Get existing initiative titles for internal reference
      const existingTitles = initiatives.map(i => i.title).join(', ');
      const referenceContext = initiatives.length > 0 
        ? `\nTHƯ VIỆN ĐỐI CHIẾU NỘI BỘ: Các sáng kiến đã có trong hệ thống: ${existingTitles}. Hãy kiểm tra xem sáng kiến hiện tại có trùng lặp hoặc kế thừa tốt từ các sáng kiến này không.`
        : "";

      const result = await service.analyzeInitiative(skTitle, skContent + referenceContext, settings.model);
      
      if (result) {
        setAnalysisResult(result);
        const { total, detailed } = parseScores(result);
        setCurrentDetailedScores(detailed);

        const newInitiative: Initiative = {
          id: Date.now().toString(),
          title: skTitle,
          author: skAuthor || 'Chưa rõ',
          unit: skUnit || 'Chưa rõ',
          score: total,
          detailedScores: detailed,
          date: new Date().toLocaleDateString('vi-VN'),
          analysisResult: result
        };

        setInitiatives(prev => [newInitiative, ...prev]);
      }
    } catch (error) {
      alert('Lỗi khi phân tích: ' + (error instanceof Error ? error.message : 'Lỗi không xác định'));
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsReadingFile(true);
    try {
      if (file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
        const arrayBuffer = await file.arrayBuffer();
        const result = await mammoth.extractRawText({ arrayBuffer });
        setSkContent(result.value);
      } else if (file.type === 'application/pdf') {
        const arrayBuffer = await file.arrayBuffer();
        const pdf = await pdfjs.getDocument({ data: arrayBuffer }).promise;
        let fullText = '';
        for (let i = 1; i <= pdf.numPages; i++) {
          const page = await pdf.getPage(i);
          const textContent = await page.getTextContent();
          const pageText = textContent.items.map((item: any) => item.str).join(' ');
          fullText += pageText + '\n';
        }
        setSkContent(fullText);
      } else {
        alert('Chỉ hỗ trợ file .docx và .pdf');
      }
    } catch (error) {
      console.error('Error reading file:', error);
      alert('Lỗi khi đọc file. Vui lòng thử lại.');
    } finally {
      setIsReadingFile(false);
      // Reset input
      e.target.value = '';
    }
  };

  const handleSendMessage = async () => {
    if (!chatInput.trim() || !analysisResult || !settings.apiKey) return;

    const userMsg = chatInput.trim();
    setChatMessages(prev => [...prev, { role: 'user', text: userMsg }]);
    setChatInput('');
    setIsChatting(true);

    try {
      const gemini = new GeminiService(settings.apiKey);
      const context = `Bạn là chuyên gia đã thẩm định sáng kiến này. 
      Nội dung thẩm định trước đó: ${analysisResult}
      Câu hỏi của giáo viên: ${userMsg}
      Hãy trả lời một cách xây dựng, chuyên nghiệp và giúp giáo viên tiến bộ.`;
      
      const response = await gemini.analyzeInitiative("Hỏi đáp chuyên gia", context, settings.model);
      if (response) {
        setChatMessages(prev => [...prev, { role: 'ai', text: response }]);
      }
    } catch (error) {
      console.error("Chat error:", error);
      setChatMessages(prev => [...prev, { role: 'ai', text: "Xin lỗi, tôi gặp lỗi khi kết nối. Vui lòng thử lại." }]);
    } finally {
      setIsChatting(false);
    }
  };

  const handleDownloadReport = async () => {
    if (!analysisResult) return;

    const lines = analysisResult.split('\n');
    const docElements: any[] = [
      new Paragraph({
        text: "BÁO CÁO THẨM ĐỊNH SÁNG KIẾN KINH NGHIỆM",
        heading: HeadingLevel.HEADING_1,
        alignment: AlignmentType.CENTER,
        spacing: { after: 200 },
      }),
      new Paragraph({
        children: [
          new TextRun({ text: "Tên sáng kiến: ", bold: true, size: 28 }),
          new TextRun({ text: skTitle, size: 28 }),
        ],
        spacing: { after: 120 },
      }),
      new Paragraph({
        children: [
          new TextRun({ text: "Tác giả: ", bold: true, size: 28 }),
          new TextRun({ text: skAuthor || "Chưa rõ", size: 28 }),
        ],
        spacing: { after: 120 },
      }),
      new Paragraph({
        children: [
          new TextRun({ text: "Đơn vị: ", bold: true, size: 28 }),
          new TextRun({ text: skUnit || "Chưa rõ", size: 28 }),
        ],
        spacing: { after: 120 },
      }),
      new Paragraph({
        children: [
          new TextRun({ text: "Ngày thẩm định: ", bold: true, size: 28 }),
          new TextRun({ text: new Date().toLocaleDateString('vi-VN'), size: 28 }),
        ],
        spacing: { after: 400 },
      }),
      new Paragraph({
        text: "NỘI DUNG THẨM ĐỊNH",
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 200, after: 200 },
      }),
    ];

    let currentTableRows: string[][] = [];

    const flushTable = () => {
      if (currentTableRows.length > 0) {
        docElements.push(new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: currentTableRows.map((row, rowIndex) => {
            return new TableRow({
              children: row.map(cellText => {
                return new TableCell({
                  children: [new Paragraph({ 
                    children: [new TextRun({ text: cellText, size: 24, bold: rowIndex === 0 })],
                    alignment: AlignmentType.LEFT
                  })],
                  shading: rowIndex === 0 ? {
                    fill: "F1F5F9", // Slate 100
                    type: ShadingType.CLEAR,
                    color: "auto"
                  } : undefined,
                  borders: {
                    top: { style: BorderStyle.SINGLE, size: 1, color: "CBD5E1" },
                    bottom: { style: BorderStyle.SINGLE, size: 1, color: "CBD5E1" },
                    left: { style: BorderStyle.SINGLE, size: 1, color: "CBD5E1" },
                    right: { style: BorderStyle.SINGLE, size: 1, color: "CBD5E1" },
                  },
                  margins: { top: 100, bottom: 100, left: 100, right: 100 }
                });
              })
            });
          })
        }));
        docElements.push(new Paragraph({ text: "", spacing: { after: 200 } }));
        currentTableRows = [];
      }
    };

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      
      if (line.startsWith('|') && line.endsWith('|')) {
        const cells = line.split('|').filter((_, index, array) => index > 0 && index < array.length - 1).map(c => c.trim());
        const isSeparator = cells.every(cell => cell.match(/^-+$/) || cell.match(/^:?-+:?$/));
        
        if (isSeparator) continue;
        currentTableRows.push(cells);
      } else {
        flushTable();
        if (line) {
          const cleanLine = line.replace(/[*#]/g, '').trim();
          docElements.push(new Paragraph({
            children: [new TextRun({ text: cleanLine, size: 28 })],
            spacing: { after: 100 },
          }));
        } else {
          docElements.push(new Paragraph({ text: "" }));
        }
      }
    }
    flushTable();

    const doc = new Document({
      sections: [{
        properties: {},
        children: docElements,
      }],
    });

    const blob = await Packer.toBlob(doc);
    saveAs(blob, `Bao_cao_tham_dinh_${skTitle.substring(0, 20)}.docx`);
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    const formData = new FormData(e.target as HTMLFormElement);
    const apiKey = formData.get('apiKey') as string;
    const model = formData.get('model') as string;
    
    setSettings({ apiKey, model });
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 3000);
  };

  return (
    <div className="flex min-h-screen bg-slate-50 font-sans">
      {/* Sidebar */}
      <aside className="hidden md:flex w-64 bg-white border-r border-slate-200 flex-col sticky top-0 h-screen">
        <div className="p-6">
          <div className="flex items-center space-x-2">
            <div className="w-10 h-10 gradient-bg rounded-lg flex items-center justify-center text-white text-xl">
              <GraduationCap size={24} />
            </div>
            <span className="text-xl font-bold tracking-tight text-slate-800">EduReview AI</span>
          </div>
        </div>
        
        <nav className="flex-1 px-4 space-y-1 py-4">
          <SidebarItem 
            icon={<LayoutDashboard size={20} />} 
            label="Tổng quan" 
            active={activeTab === 'dashboard'} 
            onClick={() => setActiveTab('dashboard')} 
          />
          <SidebarItem 
            icon={<ShieldCheck size={20} />} 
            label="Thẩm định AI" 
            active={activeTab === 'analysis'} 
            onClick={() => setActiveTab('analysis')} 
          />
          <SidebarItem 
            icon={<Database size={20} />} 
            label="Kho sáng kiến" 
            active={activeTab === 'repository'} 
            onClick={() => setActiveTab('repository')} 
          />
          <SidebarItem 
            icon={<Settings size={20} />} 
            label="Cấu hình AI" 
            active={activeTab === 'settings'} 
            onClick={() => setActiveTab('settings')} 
          />
        </nav>

        <div className="p-4 border-t border-slate-100">
          <div className={cn(
            "flex items-center space-x-2 text-xs font-medium px-3 py-2 rounded-full",
            settings.apiKey ? "bg-green-100 text-green-600" : "bg-red-100 text-red-600"
          )}>
            <span className={cn("w-2 h-2 rounded-full", settings.apiKey ? "bg-green-500" : "bg-red-500")}></span>
            <span>{settings.apiKey ? "AI Sẵn sàng" : "AI chưa cấu hình"}</span>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-6 sticky top-0 z-10">
          <h2 className="text-lg font-semibold text-slate-800">
            {activeTab === 'dashboard' && 'Tổng quan hệ thống'}
            {activeTab === 'analysis' && 'Thẩm định sáng kiến'}
            {activeTab === 'repository' && 'Kho sáng kiến'}
            {activeTab === 'settings' && 'Cấu hình hệ thống'}
          </h2>
          <div className="flex items-center space-x-4">
            <div className="h-8 w-8 rounded-full bg-slate-200 flex items-center justify-center overflow-hidden border border-slate-300">
              <User size={18} className="text-slate-500" />
            </div>
          </div>
        </header>

        <div className="p-4 md:p-8 overflow-y-auto">
          <AnimatePresence mode="wait">
            {activeTab === 'dashboard' && (
              <motion.div 
                key="dashboard"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-6"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <StatCard icon={<FileText className="text-blue-600" />} label="Tổng số sáng kiến" value={stats.total} bgColor="bg-blue-100" />
                  <StatCard icon={<CheckCircle className="text-green-600" />} label="Đạt yêu cầu" value={stats.passed} bgColor="bg-green-100" />
                  <StatCard icon={<Clock className="text-orange-600" />} label="Đang chờ duyệt" value={stats.pending} bgColor="bg-orange-100" />
                  <StatCard icon={<Star className="text-purple-600" />} label="Điểm TB AI" value={stats.avg} bgColor="bg-purple-100" />
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="glass-card p-6">
                    <h4 className="font-bold mb-4 text-slate-800">Phân loại sáng kiến</h4>
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={chartData}
                            cx="50%"
                            cy="50%"
                            innerRadius={60}
                            outerRadius={80}
                            paddingAngle={5}
                            dataKey="value"
                          >
                            {chartData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip />
                          <Legend verticalAlign="bottom" height={36}/>
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                  <div className="glass-card p-6">
                    <h4 className="font-bold mb-4 text-slate-800">Biểu đồ điểm số gần đây</h4>
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={barData}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} />
                          <XAxis dataKey="name" fontSize={10} />
                          <YAxis domain={[0, 100]} />
                          <Tooltip />
                          <Bar dataKey="score" fill="#FF9500" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === 'analysis' && (
              <motion.div 
                key="analysis"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-6"
              >
                <div className="glass-card p-6">
                  <div className="flex flex-col md:flex-row md:items-center justify-between mb-6 space-y-4 md:space-y-0">
                    <div>
                      <h3 className="text-xl font-bold text-slate-800">Thẩm định sáng kiến mới</h3>
                      <p className="text-sm text-slate-500">Dán nội dung để AI phân tích cấu trúc và tính mới</p>
                    </div>
                    <button 
                      onClick={handleRunAnalysis}
                      disabled={isAnalyzing}
                      className="px-6 py-2 gradient-bg text-white rounded-lg text-sm font-bold shadow-lg hover:opacity-90 transition flex items-center justify-center disabled:opacity-50"
                    >
                      {isAnalyzing ? (
                        <Loader2 className="mr-2 animate-spin" size={18} />
                      ) : (
                        <Wand2 className="mr-2" size={18} />
                      )}
                      Chạy AI Phân Tích
                    </button>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    <div className="lg:col-span-7 space-y-4">
                      <div className="relative">
                        <FileText className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                        <input 
                          type="text" 
                          value={skTitle}
                          onChange={(e) => setSkTitle(e.target.value)}
                          placeholder="Tên sáng kiến..." 
                          className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-primary outline-none transition"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="relative">
                          <User className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                          <input 
                            type="text" 
                            value={skAuthor}
                            onChange={(e) => setSkAuthor(e.target.value)}
                            placeholder="Tác giả" 
                            className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-primary transition"
                          />
                        </div>
                        <div className="relative">
                          <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                          <input 
                            type="text" 
                            value={skUnit}
                            onChange={(e) => setSkUnit(e.target.value)}
                            placeholder="Đơn vị" 
                            className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-primary transition"
                          />
                        </div>
                      </div>
                      <textarea 
                        rows={12} 
                        value={skContent}
                        onChange={(e) => setSkContent(e.target.value)}
                        placeholder="Nội dung sáng kiến..." 
                        className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-primary outline-none resize-none transition"
                      ></textarea>

                      <div className="flex items-center space-x-3">
                        <label className="flex items-center space-x-2 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg cursor-pointer transition text-sm font-medium border border-slate-200">
                          {isReadingFile ? (
                            <Loader2 size={16} className="animate-spin" />
                          ) : (
                            <Upload size={16} />
                          )}
                          <span>Tải tài liệu (.docx, .pdf)</span>
                          <input 
                            type="file" 
                            accept=".docx,.pdf" 
                            className="hidden" 
                            onChange={handleFileUpload}
                            disabled={isReadingFile}
                          />
                        </label>
                        <span className="text-[10px] text-slate-400 italic">Hệ thống sẽ tự động trích xuất văn bản từ file</span>
                      </div>
                    </div>

                    <div className="lg:col-span-5">
                      <div className="bg-slate-50 rounded-xl p-6 h-full border border-dashed border-slate-300 relative min-h-[400px]">
                        {!isAnalyzing && !analysisResult && (
                          <div className="flex flex-col items-center justify-center h-full text-center space-y-3 opacity-60 absolute inset-0">
                            <Wand2 size={48} className="text-slate-300" />
                            <p>Kết quả thẩm định từ AI<br />sẽ hiển thị tại đây</p>
                          </div>
                        )}
                        
                        {isAnalyzing && (
                          <div className="flex flex-col items-center justify-center h-full space-y-4 absolute inset-0">
                            <Loader2 className="text-primary animate-spin" size={48} />
                            <p className="text-primary font-medium">AI đang xử lý dữ liệu...</p>
                          </div>
                        )}

                        {analysisResult && (
                          <div className="h-full overflow-y-auto space-y-6">
                            {currentDetailedScores && (
                              <div className="h-64 w-full bg-white rounded-xl border border-slate-100 p-2">
                                <ResponsiveContainer width="100%" height="100%">
                                  <RadarChart cx="50%" cy="50%" outerRadius="80%" data={radarData}>
                                    <PolarGrid />
                                    <PolarAngleAxis dataKey="subject" fontSize={10} />
                                    <PolarRadiusAxis angle={30} domain={[0, 3]} fontSize={8} />
                                    <Radar
                                      name="Điểm số"
                                      dataKey="A"
                                      stroke="#4A90E2"
                                      fill="#4A90E2"
                                      fillOpacity={0.6}
                                    />
                                  </RadarChart>
                                </ResponsiveContainer>
                              </div>
                            )}
                            <div className="prose prose-slate max-w-none text-sm p-2">
                              <ReactMarkdown remarkPlugins={[remarkGfm]}>{analysisResult}</ReactMarkdown>
                            </div>

                            <div className="flex justify-center pt-4 border-t border-slate-100">
                              <button 
                                onClick={handleDownloadReport}
                                className="flex items-center space-x-2 px-6 py-2 bg-white hover:bg-slate-50 text-slate-700 rounded-lg transition border border-slate-200 shadow-sm font-bold"
                              >
                                <FileDown size={18} className="text-primary" />
                                <span>Tải báo cáo .docx</span>
                              </button>
                            </div>

                            {/* Chat with Expert Section */}
                            <div className="mt-8 pt-6 border-t border-slate-200">
                              <div className="flex items-center space-x-2 mb-4">
                                <div className="w-8 h-8 bg-primary/10 rounded-full flex items-center justify-center text-primary">
                                  <User size={16} />
                                </div>
                                <h4 className="font-bold text-slate-800">Trợ lý đối thoại (Chat with Expert)</h4>
                              </div>
                              
                              <div className="bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col h-[400px]">
                                <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/50">
                                  {chatMessages.length === 0 && (
                                    <div className="text-center py-10 text-slate-400">
                                      <p className="text-sm italic">Bạn có thắc mắc về kết quả thẩm định?<br/>Hãy đặt câu hỏi cho chuyên gia tại đây.</p>
                                    </div>
                                  )}
                                  {chatMessages.map((msg, idx) => (
                                    <div key={idx} className={cn(
                                      "flex",
                                      msg.role === 'user' ? "justify-end" : "justify-start"
                                    )}>
                                      <div className={cn(
                                        "max-w-[85%] p-3 rounded-2xl text-sm",
                                        msg.role === 'user' 
                                          ? "bg-primary text-white rounded-tr-none" 
                                          : "bg-white border border-slate-200 text-slate-800 rounded-tl-none shadow-sm"
                                      )}>
                                        <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.text}</ReactMarkdown>
                                      </div>
                                    </div>
                                  ))}
                                  {isChatting && (
                                    <div className="flex justify-start">
                                      <div className="bg-white border border-slate-200 p-3 rounded-2xl rounded-tl-none shadow-sm">
                                        <Loader2 size={16} className="animate-spin text-primary" />
                                      </div>
                                    </div>
                                  )}
                                </div>
                                <div className="p-3 bg-white border-t border-slate-200 flex items-center space-x-2">
                                  <input 
                                    type="text" 
                                    value={chatInput}
                                    onChange={(e) => setChatInput(e.target.value)}
                                    onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                                    placeholder="Đặt câu hỏi cho chuyên gia..."
                                    className="flex-1 px-4 py-2 bg-slate-100 border-none rounded-full text-sm focus:ring-2 focus:ring-primary outline-none transition"
                                  />
                                  <button 
                                    onClick={handleSendMessage}
                                    disabled={isChatting || !chatInput.trim()}
                                    className="w-10 h-10 bg-primary text-white rounded-full flex items-center justify-center hover:opacity-90 transition disabled:opacity-50"
                                  >
                                    <Wand2 size={18} />
                                  </button>
                                </div>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === 'repository' && (
              <motion.div 
                key="repository"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-6"
              >
                <div className="glass-card overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left">
                      <thead className="bg-slate-50 border-b border-slate-100">
                        <tr>
                          <th className="p-4 text-sm font-bold text-slate-600">STT</th>
                          <th className="p-4 text-sm font-bold text-slate-600">Tên sáng kiến</th>
                          <th className="p-4 text-sm font-bold text-slate-600">Tác giả</th>
                          <th className="p-4 text-sm font-bold text-slate-600">Điểm AI</th>
                          <th className="p-4 text-sm font-bold text-slate-600">Ngày</th>
                        </tr>
                      </thead>
                      <tbody>
                        {initiatives.length > 0 ? (
                          initiatives.map((i, idx) => (
                            <tr key={i.id} className="border-b border-slate-50 hover:bg-slate-50 transition">
                              <td className="p-4 text-sm text-slate-500">{idx + 1}</td>
                              <td className="p-4 text-sm font-medium text-slate-800">{i.title}</td>
                              <td className="p-4 text-sm text-slate-600">{i.author}</td>
                              <td className="p-4 text-sm">
                                <span className={cn(
                                  "font-bold px-2 py-1 rounded text-xs",
                                  i.score >= 8 ? "bg-green-100 text-green-700" :
                                  i.score >= 6.5 ? "bg-blue-100 text-blue-700" :
                                  i.score >= 5 ? "bg-orange-100 text-orange-700" :
                                  "bg-red-100 text-red-700"
                                )}>
                                  {i.score}/10
                                </span>
                              </td>
                              <td className="p-4 text-sm text-slate-500 flex items-center">
                                <Calendar size={14} className="mr-1" />
                                {i.date}
                              </td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan={5} className="p-12 text-center text-slate-400 italic">
                              Chưa có dữ liệu sáng kiến nào
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === 'settings' && (
              <motion.div 
                key="settings"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="max-w-xl mx-auto"
              >
                <div className="glass-card p-8 space-y-6">
                  <div className="flex items-center space-x-3 mb-2">
                    <Settings className="text-primary" size={24} />
                    <h3 className="text-xl font-bold text-slate-800">Cấu hình hệ thống</h3>
                  </div>
                  <form onSubmit={handleSaveSettings} className="space-y-5">
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-2">Google Gemini API Key:</label>
                      <input 
                        type="password" 
                        name="apiKey"
                        defaultValue={settings.apiKey}
                        placeholder="Dán API Key của bạn..." 
                        className="w-full px-4 py-2 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-primary transition"
                      />
                      <p className="text-[10px] text-slate-500 mt-1">Lấy key tại <a href="https://aistudio.google.com/app/apikey" target="_blank" className="text-primary underline">AI Studio</a></p>
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-2">Model AI:</label>
                      <select 
                        name="model"
                        defaultValue={settings.model}
                        className="w-full px-4 py-2 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-primary transition bg-white"
                      >
                        <option value="gemini-3-flash-preview">Gemini 3 Flash (Nhanh & Ổn định)</option>
                        <option value="gemini-3.1-pro-preview">Gemini 3.1 Pro (Thông minh nhất)</option>
                        <option value="gemini-flash-latest">Gemini Flash Latest</option>
                      </select>
                    </div>
                    <button 
                      type="submit"
                      disabled={isSaved}
                      className={cn(
                        "w-full py-3 text-white rounded-lg font-bold shadow-lg transition transform active:scale-[0.98] flex items-center justify-center space-x-2",
                        isSaved ? "bg-green-500" : "gradient-bg hover:opacity-90"
                      )}
                    >
                      {isSaved ? (
                        <>
                          <CheckCircle size={20} />
                          <span>Đã lưu thành công!</span>
                        </>
                      ) : (
                        <span>Lưu cấu hình</span>
                      )}
                    </button>
                  </form>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>

      {/* Mobile Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 flex justify-around py-2 px-4 z-50">
        <MobileNavItem icon={<LayoutDashboard size={20} />} active={activeTab === 'dashboard'} onClick={() => setActiveTab('dashboard')} />
        <MobileNavItem icon={<ShieldCheck size={20} />} active={activeTab === 'analysis'} onClick={() => setActiveTab('analysis')} />
        <MobileNavItem icon={<Database size={20} />} active={activeTab === 'repository'} onClick={() => setActiveTab('repository')} />
        <MobileNavItem icon={<Settings size={20} />} active={activeTab === 'settings'} onClick={() => setActiveTab('settings')} />
      </nav>

      {/* Success Toast */}
      <AnimatePresence>
        {isSaved && (
          <motion.div 
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 50 }}
            className="fixed bottom-20 md:bottom-10 right-1/2 translate-x-1/2 md:right-10 md:translate-x-0 z-[100]"
          >
            <div className="bg-slate-800 text-white px-6 py-3 rounded-full shadow-2xl flex items-center space-x-3 border border-slate-700">
              <div className="w-6 h-6 bg-green-500 rounded-full flex items-center justify-center">
                <CheckCircle size={14} />
              </div>
              <span className="font-medium">Đã lưu cấu hình hệ thống!</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function SidebarItem({ icon, label, active, onClick }: { icon: React.ReactNode, label: string, active: boolean, onClick: () => void }) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        "w-full flex items-center space-x-3 p-3 rounded-lg transition-all duration-200",
        active 
          ? "bg-blue-50 text-primary font-semibold border-r-4 border-primary" 
          : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
      )}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

function MobileNavItem({ icon, active, onClick }: { icon: React.ReactNode, active: boolean, onClick: () => void }) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        "p-2 rounded-lg transition-colors",
        active ? "text-primary bg-blue-50" : "text-slate-400"
      )}
    >
      {icon}
    </button>
  );
}

function StatCard({ icon, label, value, bgColor }: { icon: React.ReactNode, label: string, value: string | number, bgColor: string }) {
  return (
    <div className="glass-card p-5 flex items-center space-x-4">
      <div className={cn("p-3 rounded-xl", bgColor)}>
        {icon}
      </div>
      <div>
        <p className="text-xs text-slate-500 font-medium">{label}</p>
        <h3 className="text-xl font-bold text-slate-800">{value}</h3>
      </div>
    </div>
  );
}
