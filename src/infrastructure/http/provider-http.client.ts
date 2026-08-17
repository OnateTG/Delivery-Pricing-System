import { Injectable, Inject } from '@nestjs/common';
import axios, { AxiosInstance, AxiosError, AxiosRequestConfig, AxiosResponse } from 'axios';
import { ConfigService } from '@nestjs/config';
import { MetricsService } from '../observability/metrics.service';

export type ProviderHttpClientOptions = {
  provider: string;
  capability: string;
  timeoutMs: number;
  maxRetries: number;
  initialDelayMs: number;
  maxDelayMs: number;
};

@Injectable()
export class ProviderHttpClient {
  private readonly client: AxiosInstance;

  constructor(
    @Inject(ConfigService) private readonly config: ConfigService,
    private readonly metrics: MetricsService,
  ) {
    this.client = axios.create({
      timeout: this.config.get<number>('PROVIDER_HTTP_TIMEOUT_MS', 10000),
    });
  }

  async request<T>(config: AxiosRequestConfig, opts: ProviderHttpClientOptions): Promise<T> {
    const start = Date.now();
    let lastError: AxiosError | undefined;
    let delay = opts.initialDelayMs;

    for (let attempt = 0; attempt <= opts.maxRetries; attempt++) {
      try {
        const response: AxiosResponse<T> = await this.client.request(config);
        const latencyMs = Date.now() - start;
        this.metrics.recordProviderCall(opts.provider, opts.capability, 'success', latencyMs);
        return response.data;
      } catch (error) {
        lastError = error as AxiosError;
        const isRetryable = this.isRetryable(lastError);
        if (!isRetryable || attempt === opts.maxRetries) {
          const latencyMs = Date.now() - start;
          this.metrics.recordProviderCall(opts.provider, opts.capability, 'failure', latencyMs);
          throw new Error(`${opts.provider} ${opts.capability} failed: ${lastError.message}`);
        }
        await this.sleep(delay);
        delay = Math.min(delay * 2, opts.maxDelayMs);
      }
    }
    throw lastError ? new Error(`${opts.provider} ${opts.capability} failed: ${lastError.message}`) : new Error('Unknown provider error');
  }

  private isRetryable(error: AxiosError): boolean {
    if (!error.response) return true;
    const status = error.response.status;
    return [502, 503, 504].includes(status);
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
