import { Injectable, OnModuleInit } from '@nestjs/common';
import type { RoutingProvider } from './routing-provider.interface';

@Injectable()
export class RoutingProviderRegistry implements OnModuleInit {
  private readonly providers = new Map<string, RoutingProvider>();

  register(provider: RoutingProvider): void {
    this.providers.set(provider.name, provider);
  }

  registerAll(providers: RoutingProvider[]): void {
    for (const provider of providers) {
      this.register(provider);
    }
  }

  get(name: string): RoutingProvider {
    const provider = this.providers.get(name);
    if (!provider) {
      throw new Error(`Routing provider "${name}" is not registered.`);
    }
    return provider;
  }

  has(name: string): boolean {
    return this.providers.has(name);
  }

  list(): RoutingProvider[] {
    return Array.from(this.providers.values());
  }

  onModuleInit(): void {}
}