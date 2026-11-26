import type { GrammarDetailDto } from "@modules/grammar/dto/grammar.dto";

/**
 * Dữ liệu cứng cho PR hợp đồng API. Sẽ thay bằng bảng grammar + seed/grammar/*.json (T2 của Thắng).
 * Đúng format T2: { slug, title, group, formula, usage, examples[], commonMistakes[], suggestedQuestions[3] }.
 */
export const GRAMMAR_SAMPLE: readonly GrammarDetailDto[] = [
  {
    slug: "present-perfect",
    title: "Thì hiện tại hoàn thành (Present Perfect)",
    group: "Thì",
    formula: "S + have/has + V3/ed",
    usage:
      "Hành động bắt đầu trong quá khứ, kéo dài đến hiện tại, hoặc vừa xảy ra và còn ảnh hưởng tới hiện tại.",
    examples: [
      "She has lived in London since 2015.",
      "I have just finished my homework.",
    ],
    commonMistakes: [
      "Dùng với mốc thời gian quá khứ cụ thể: *I have seen him yesterday* → I saw him yesterday.",
    ],
    suggestedQuestions: [
      "Khi nào dùng since và khi nào dùng for?",
      "Hiện tại hoàn thành khác quá khứ đơn thế nào?",
      "Cho tôi 3 câu ví dụ về trải nghiệm.",
    ],
  },
  {
    slug: "past-simple",
    title: "Thì quá khứ đơn (Past Simple)",
    group: "Thì",
    formula: "S + V2/ed",
    usage:
      "Hành động đã xảy ra và kết thúc tại một thời điểm xác định trong quá khứ.",
    examples: ["I visited Hanoi last year.", "They didn't come to the party."],
    commonMistakes: ["Quên đổi động từ bất quy tắc: *I goed* → I went."],
    suggestedQuestions: [
      "Liệt kê 10 động từ bất quy tắc hay gặp.",
      "Cách phát âm đuôi -ed?",
      "Quá khứ đơn khác quá khứ tiếp diễn thế nào?",
    ],
  },
  {
    slug: "conditional-type-2",
    title: "Câu điều kiện loại 2 (Second Conditional)",
    group: "Câu điều kiện",
    formula: "If + S + V2/ed, S + would + V",
    usage: "Giả định không có thật hoặc khó xảy ra ở hiện tại hay tương lai.",
    examples: [
      "If I were you, I would apologise.",
      "If she had more time, she would learn Japanese.",
    ],
    commonMistakes: [
      "Dùng would trong mệnh đề if: *If I would have money* → If I had money.",
    ],
    suggestedQuestions: [
      "Vì sao dùng were cho mọi ngôi?",
      "Câu điều kiện loại 2 khác loại 3 thế nào?",
      "Có thể thay would bằng could hoặc might không?",
    ],
  },
  {
    slug: "passive-voice",
    title: "Câu bị động (Passive Voice)",
    group: "Bị động",
    formula: "S + be + V3/ed (+ by O)",
    usage:
      "Nhấn mạnh hành động hoặc đối tượng chịu tác động, thay vì người thực hiện.",
    examples: [
      "The bridge was built in 1990.",
      "English is spoken all over the world.",
    ],
    commonMistakes: [
      "Quên chia be theo thì: *The letter send yesterday* → The letter was sent yesterday.",
    ],
    suggestedQuestions: [
      "Khi nào nên bỏ by + tác nhân?",
      "Bị động của thì hiện tại hoàn thành viết thế nào?",
      "Bị động với động từ có 2 tân ngữ?",
    ],
  },
];
