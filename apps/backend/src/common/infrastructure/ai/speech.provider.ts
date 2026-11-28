import { t } from "@common/i18n/t";
import { Configuration } from "@config/configuration";
import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

export interface PronWord {
  word: string;
  score: number;
  /** None | Mispronunciation | Omission | Insertion ... */
  errorType: string;
}

export interface PronAssessment {
  accuracy: number;
  fluency: number;
  completeness: number;
  prosody: number | null;
  words: PronWord[];
}

interface AzureWord {
  Word: string;
  AccuracyScore?: number;
  ErrorType?: string;
  PronunciationAssessment?: { AccuracyScore?: number; ErrorType?: string };
}
interface AzureScores {
  AccuracyScore?: number;
  FluencyScore?: number;
  CompletenessScore?: number;
  ProsodyScore?: number;
}
interface AzureNBest extends AzureScores {
  Display?: string;
  PronunciationAssessment?: AzureScores;
  Words?: AzureWord[];
}
interface AzureResult {
  RecognitionStatus: string;
  DisplayText?: string;
  NBest?: AzureNBest[];
}

const TIMEOUT_MS = 30_000;

/**
 * Azure Speech REST short-audio (WAV PCM, ≤ 60 giây/request), gọi bằng fetch, không SDK.
 * Một hàm/1 đoạn audio; cắt đoạn và gộp điểm do AiGradingService làm.
 */
@Injectable()
export class SpeechProvider {
  private readonly logger = new Logger(SpeechProvider.name);

  constructor(private readonly config: ConfigService<Configuration>) {}

  get available(): boolean {
    return !!this.config.get("azureSpeech.key", { infer: true });
  }

  /** Chuyển giọng nói thành văn bản. Im lặng/không nhận ra => "". */
  async transcribe(wav: Buffer, sampleRate: number): Promise<string> {
    const res = await this.call(wav, sampleRate);
    if (res.RecognitionStatus !== "Success") return "";
    return res.NBest?.[0]?.Display ?? res.DisplayText ?? "";
  }

  /** Chấm phát âm theo referenceText (unscripted: reference = transcript của chính đoạn đó). */
  async assessPronunciation(
    wav: Buffer,
    sampleRate: number,
    referenceText: string,
  ): Promise<PronAssessment> {
    const header = Buffer.from(
      JSON.stringify({
        ReferenceText: referenceText,
        GradingSystem: "HundredMark",
        Granularity: "Word",
        Dimension: "Comprehensive",
        EnableMiscue: false,
        EnableProsodyAssessment: true,
      }),
    ).toString("base64");
    const res = await this.call(wav, sampleRate, {
      "Pronunciation-Assessment": header,
    });
    const best = res.NBest?.[0];
    if (res.RecognitionStatus !== "Success" || !best) {
      this.logger.warn(`Azure pronunciation: ${res.RecognitionStatus}`);
      throw new ServiceUnavailableException(t("errors.ai.pronunciationFailed"));
    }
    const s = { ...best, ...best.PronunciationAssessment };
    return {
      accuracy: s.AccuracyScore ?? 0,
      fluency: s.FluencyScore ?? 0,
      completeness: s.CompletenessScore ?? 0,
      prosody: s.ProsodyScore ?? null,
      words: (best.Words ?? []).map((w) => ({
        word: w.Word,
        score: w.PronunciationAssessment?.AccuracyScore ?? w.AccuracyScore ?? 0,
        errorType:
          w.PronunciationAssessment?.ErrorType ?? w.ErrorType ?? "None",
      })),
    };
  }

  private async call(
    wav: Buffer,
    sampleRate: number,
    extraHeaders: Record<string, string> = {},
  ): Promise<AzureResult> {
    const key = this.config.get("azureSpeech.key", { infer: true });
    const region = this.config.get("azureSpeech.region", { infer: true });
    if (!key)
      throw new ServiceUnavailableException(t("errors.ai.speechUnavailable"));
    const url = `https://${region}.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1?language=en-US&format=detailed`;
    let res: Response;
    try {
      res = await fetch(url, {
        method: "POST",
        headers: {
          "Ocp-Apim-Subscription-Key": key,
          "Content-Type": `audio/wav; codecs=audio/pcm; samplerate=${sampleRate}`,
          Accept: "application/json",
          ...extraHeaders,
        },
        body: new Uint8Array(wav),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (e) {
      this.logger.error(`Azure Speech không gọi được: ${String(e)}`);
      throw new ServiceUnavailableException(t("errors.ai.speechUnavailable"));
    }
    if (res.status === 400)
      throw new BadRequestException(t("errors.ai.audioInvalid"));
    if (!res.ok) {
      this.logger.error(
        `Azure Speech ${res.status}: ${(await res.text()).slice(0, 300)}`,
      );
      throw new ServiceUnavailableException(t("errors.ai.speechUnavailable"));
    }
    return (await res.json()) as AzureResult;
  }
}
