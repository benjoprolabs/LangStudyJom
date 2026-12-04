export const COMMANDS = ['daily', 'viral', 'cheap', 'highcommission', 'evergreen', 'niche', 'tiktok', 'shopee', 'compare', 'profit', 'content', 'top20', 'report'] as const;
export type CommandName = (typeof COMMANDS)[number];

export interface ParsedCommand {
  name: CommandName;
  args: string;
  /** Hash route to open. */
  route: string;
}

/** Turn "/niche pets" etc. into a route. Returns null for unknown commands or text without a leading slash. */
export function parseCommand(input: string): ParsedCommand | null {
  const m = input.trim().match(/^\/([a-z0-9]+)\s*(.*)$/i);
  if (!m) return null;
  const name = m[1]!.toLowerCase() as CommandName;
  if (!COMMANDS.includes(name)) return null;
  const args = m[2]!.trim();
  const qs = (o: Record<string, string>) => {
    const p = new URLSearchParams(Object.entries(o).filter(([, v]) => v !== ''));
    const s = p.toString();
    return s ? `?${s}` : '';
  };
  switch (name) {
    case 'daily':
    case 'top20':
      return { name, args, route: '/report' };
    case 'report':
      return { name, args, route: '/report?kind=market' };
    case 'viral':
      return { name, args, route: `/trends${qs({ status: 'viral', q: args })}` };
    case 'evergreen':
      return { name, args, route: `/trends${qs({ status: 'evergreen', q: args })}` };
    case 'cheap':
      return { name, args, route: '/price?max=30' };
    case 'highcommission':
      return { name, args, route: `/commission${qs({ q: args })}` };
    case 'niche':
      return { name, args, route: `/hunter${qs({ q: args })}` };
    case 'tiktok':
      return { name, args, route: `/research/tiktok${qs({ q: args })}` };
    case 'shopee':
      return { name, args, route: `/research/shopee${qs({ q: args })}` };
    case 'compare':
      return { name, args, route: '/watchlist?tab=compare' };
    case 'profit': {
      const [price = '', pct = ''] = args.split(/\s+/).map((x) => x.replace(/^rm/i, '').replace(/%$/, ''));
      return { name, args, route: `/profit${qs({ price: /^\d+(\.\d+)?$/.test(price) ? price : '', pct: /^\d+(\.\d+)?$/.test(pct) ? pct : '' })}` };
    }
    case 'content':
      return { name, args, route: `/content${qs({ q: args })}` };
  }
}
