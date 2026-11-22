export enum FileType {
  IMAGE = "image",
  DOCUMENT = "document",
  VIDEO = "video",
  AUDIO = "audio",
  OTHER = "other",
}

export type MetaData = {
  width?: number;
  height?: number;
  duration?: number;
  thumbnail?: string;
  [key: string]: unknown;
};

export const ALLOW_MIME_TYPES: {
  [key in "image" | "document" | "audio" | "data"]: Array<{
    ext: string;
    type: string;
  }>;
} = {
  image: [
    { ext: "webp", type: "image/webp" },
    { ext: "bmp", type: "image/bmp" },
    { ext: "jpg", type: "image/jpg" },
    { ext: "jpeg", type: "image/jpeg" },
    { ext: "png", type: "image/png" },
    { ext: "gif", type: "image/gif" },
  ],

  audio: [
    { ext: "mp3", type: "audio/mpeg" },
    { ext: "mp3", type: "audio/mp3" },
    { ext: "mp3", type: "audio/x-mp3" },
  ],

  document: [
    { ext: "txt", type: "text/plain" },
    { ext: "pdf", type: "application/pdf" },
    { ext: "doc", type: "application/msword" },
    {
      ext: "docx",
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    },
    {
      ext: "docx",
      type: "application/wps-office.docx",
    },
    { ext: "xls", type: "application/vnd.ms-excel" },
    {
      ext: "xlsx",
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    },
    {
      ext: "xlsx",
      type: "application/wps-office.xlsx",
    },
    { ext: "ppt", type: "application/vnd.ms-powerpoint" },
    {
      ext: "pptx",
      type: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    },
  ],

  data: [],
};

ALLOW_MIME_TYPES.data = [
  ...ALLOW_MIME_TYPES.image,
  ...ALLOW_MIME_TYPES.document,
  ...ALLOW_MIME_TYPES.audio,
];
