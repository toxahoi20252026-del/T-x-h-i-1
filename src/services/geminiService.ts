import { GoogleGenAI, GenerateContentResponse, ThinkingLevel } from "@google/genai";

export class GeminiService {
  private ai: GoogleGenAI;

  constructor(apiKey: string) {
    this.ai = new GoogleGenAI({ apiKey });
  }

  async analyzeInitiative(title: string, content: string, modelName: string = "gemini-3-flash-preview"): Promise<string | undefined> {
    const isPro = modelName.includes("pro");
    
    const prompt = `Bạn là một Hội đồng Thẩm định đa năng với các vai trò:
    1. Giáo viên dạy Ngữ văn ưu tú, am tường nghệ thuật ngôn từ.
    2. Giáo sư Ngôn ngữ học đầu ngành, chuyên gia về cấu trúc và ngữ nghĩa tiếng Việt.
    3. Chuyên gia kiểm duyệt lỗi chính tả và hành văn với 45 năm kinh nghiệm.
    4. Chuyên gia Phân tích Dữ liệu và Kiểm định chất lượng giáo dục.

    Nhiệm vụ của bạn là thẩm định sáng kiến sau đây dựa trên THANG ĐIỂM CHUẨN (Quyết định số 2019/QĐ-UBND tỉnh Kiên Giang) và các tiêu chuẩn cao cấp về tính xác thực, nguyên bản.

    TIÊU ĐỀ: ${title}
    NỘI DUNG: ${content}

    ---
    TIÊU CHUẨN THẨM ĐỊNH NÂNG CAO:
    - **Kiểm tra tính xác thực của số liệu**: Phân tích các bảng biểu, số liệu thống kê. Phát hiện các mâu thuẫn toán học, các con số "quá đẹp" hoặc thiếu thực tế.
    - **Phát hiện đạo văn & AI**: Nhận diện các đoạn văn có phong cách máy móc, thiếu dấu ấn cá nhân hoặc có dấu hiệu sao chép từ các nguồn phổ biến.
    - **Trích dẫn bằng chứng**: Khi nhận xét, phải trích dẫn cụ thể câu văn hoặc số liệu từ bản thảo để làm bằng chứng.
    - **Ngôn ngữ góp ý**: Sử dụng ngôn ngữ sư phạm, mang tính xây dựng (Sandwich method), khích lệ nhưng vẫn thẳng thắn chỉ ra sai sót.
    - **Căn cứ pháp lý**: Nghị định 30/2020/NĐ-CP và Từ điển tiếng Việt (Hoàng Phê).

    ---
    THANG ĐIỂM CHI TIẾT ĐỂ CHẤM:
    1. Hình thức (Tối đa 1 điểm): Cấu trúc, thể thức Nghị định 30, chính tả.
    2. Tính khoa học và thực tiễn (Tối đa 1 điểm): Logic, lập luận, bằng chứng thực tế.
    3. Tính mới và sáng tạo (Tối đa 3 điểm): Sự khác biệt, giải pháp đột phá.
    4. Khả năng áp dụng (Tối đa 3 điểm): Phạm vi lan tỏa, tính khả thi.
    5. Hiệu quả (Tối đa 2 điểm): Hiệu quả định lượng và định tính.

    ---
    YÊU CẦU PHẢN HỒI (Markdown):
    - Phân tích chi tiết từng tiêu chuẩn, có trích dẫn bằng chứng từ bản thảo.
    - **ĐÁNH GIÁ TÍNH XÁC THỰC & NGUYÊN BẢN**: Nhận xét về độ tin cậy của số liệu và dấu hiệu sử dụng AI/đạo văn.
    - **KIỂM DUYỆT LỖI CHÍNH TẢ & HÀNH VĂN (Chuyên sâu)**: 
        * Trình bày bảng chi tiết: | STT | Lỗi sai | Căn cứ | Cách sửa tối ưu |
    - **LỘ TRÌNH PHÁT TRIỂN CÁ NHÂN**: Gợi ý cho giáo viên các khóa học, kỹ năng hoặc hướng nghiên cứu tiếp theo để nâng tầm năng lực từ sáng kiến này.
    - **Gợi ý nâng cấp (Sắc bén)**: Các đoạn văn mẫu nâng tầm học thuật.

    ---
    BẮT BUỘC TRÍCH XUẤT ĐIỂM Ở CUỐI (Định dạng chuẩn):
    [SCORES]
    Hình thức: [0-1]
    Khoa học: [0-1]
    Tính mới: [0-3]
    Áp dụng: [0-3]
    Hiệu quả: [0-2]
    TỔNG ĐIỂM: [Tổng]/10
    [/SCORES]`;

    try {
      const response: GenerateContentResponse = await this.ai.models.generateContent({
        model: modelName,
        contents: [{ parts: [{ text: prompt }] }],
        config: {
          thinkingConfig: isPro ? { thinkingLevel: ThinkingLevel.HIGH } : undefined,
          temperature: 0.4, // Giảm temperature để kết quả ổn định và chuyên nghiệp hơn
        }
      });
      return response.text;
    } catch (error) {
      console.error("Gemini API Error:", error);
      throw error;
    }
  }
}
