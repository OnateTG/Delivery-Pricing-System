import { Injectable, OnModuleInit } from '@nestjs/common';
import type { LocationProvider } from './location-provider.interface';

@Injectable()
export class ProviderRegistry implements OnModuleInit {
  private readonly providers = new Map<string, LocationProvider>();

  register(provider: LocationProvider): void {
    this.providers.set(provider.name, provider);
  }

  registerAll(providers: LocationProvider[]): void {
    for (const provider of providers) {
      this.register(provider);
    }
  }

  get(name: string): LocationProvider {
    const provider = this.providers.get(name);
    if (!provider) {
      throw new Error(`Location provider "${name}" is not registered.`);
    }
    return provider;
  }

  has(name: string): boolean {
    return this.providers.has(name);
  }

  list(): LocationProvider[] {
    return Array.from(this.providers.values());
  }

  onModuleInit(): void {}
}