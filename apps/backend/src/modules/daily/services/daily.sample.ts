import type {
  DailyCardDto,
  DailyQuestionDto,
} from "@modules/daily/dto/daily.dto";

/**
 * Dữ liệu cứng cho PR hợp đồng API.
 * TODO(O3a): words lấy từ VocabService.pickNew (O1), questions từ ngân hàng câu (H1) ưu tiên weakTags (H6).
 */
export const DAILY_CARDS: readonly DailyCardDto[] = [
  {
    id: "c0000000-0000-4000-8000-000000000001",
    word: "resilient",
    ipa: "/rɪˈzɪliənt/",
    pos: "adjective",
    meaningVi: "kiên cường, mau phục hồi",
    example: "Children are often remarkably resilient.",
    cefr: "C1",
  },
  {
    id: "c0000000-0000-4000-8000-000000000002",
    word: "commute",
    ipa: "/kəˈmjuːt/",
    pos: "verb",
    meaningVi: "đi lại (giữa nhà và nơi làm)",
    example: "I commute to work by bus.",
    cefr: "B1",
  },
  {
    id: "c0000000-0000-4000-8000-000000000003",
    word: "sustainable",
    ipa: "/səˈsteɪnəbl/",
    pos: "adjective",
    meaningVi: "bền vững",
    example: "We need sustainable energy sources.",
    cefr: "B2",
  },
  {
    id: "c0000000-0000-4000-8000-000000000004",
    word: "deadline",
    ipa: "/ˈdedlaɪn/",
    pos: "noun",
    meaningVi: "hạn chót",
    example: "The deadline for the report is Friday.",
    cefr: "B1",
  },
  {
    id: "c0000000-0000-4000-8000-000000000005",
    word: "thrive",
    ipa: "/θraɪv/",
    pos: "verb",
    meaningVi: "phát triển mạnh",
    example: "These plants thrive in warm weather.",
    cefr: "B2",
  },
  {
    id: "c0000000-0000-4000-8000-000000000006",
    word: "ambiguous",
    ipa: "/æmˈbɪɡjuəs/",
    pos: "adjective",
    meaningVi: "mơ hồ, nhiều nghĩa",
    example: "The instructions were ambiguous.",
    cefr: "C1",
  },
];

export const DAILY_QUESTIONS: readonly DailyQuestionDto[] = [
  {
    id: "q0000000-0000-4000-8000-000000000001",
    type: "mcq",
    prompt: "She ___ in London since 2015.",
    options: ["lives", "has lived", "lived", "is living"],
    answer: ["has lived"],
    explanation: "Có 'since 2015' nên dùng hiện tại hoàn thành.",
    tags: ["present-perfect"],
  },
  {
    id: "q0000000-0000-4000-8000-000000000002",
    type: "mcq",
    prompt: "If I ___ you, I would apologise.",
    options: ["am", "was", "were", "be"],
    answer: ["were"],
    explanation: "Câu điều kiện loại 2 dùng 'were' cho mọi ngôi.",
    tags: ["conditional-type-2"],
  },
  {
    id: "q0000000-0000-4000-8000-000000000003",
    type: "fill",
    prompt: "The bridge ___ (build) in 1990.",
    answer: ["was built"],
    explanation: "Bị động quá khứ đơn: was/were + V3.",
    tags: ["passive-voice"],
  },
  {
    id: "q0000000-0000-4000-8000-000000000004",
    type: "tfng",
    prompt:
      "Đoạn văn: 'Urban farms reduce transport costs.' Nhận định: Urban farms make food more expensive.",
    answer: ["FALSE"],
    explanation: "Đoạn văn nói giảm chi phí, trái với nhận định.",
    tags: ["detail"],
  },
  {
    id: "q0000000-0000-4000-8000-000000000005",
    type: "mcq",
    prompt: "Choose the synonym of 'thrive'.",
    options: ["flourish", "decline", "wander", "hesitate"],
    answer: ["flourish"],
    tags: ["vocab"],
  },
  {
    id: "q0000000-0000-4000-8000-000000000006",
    type: "fill",
    prompt: "I ___ (visit) Hanoi last year.",
    answer: ["visited"],
    explanation: "Có 'last year' nên dùng quá khứ đơn.",
    tags: ["past-simple"],
  },
];
