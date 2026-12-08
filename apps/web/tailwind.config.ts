import type { Config } from "tailwindcss";
import defaultTheme from "tailwindcss/defaultTheme";

const config: Config = {
    darkMode: ["class"],
    content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "*.{js,ts,jsx,tsx,mdx}"
  ],
  theme: {
  	extend: {
  		fontFamily: {
  			sans: ['var(--font-urbanist)', ...defaultTheme.fontFamily.sans]
  		},
  		fontSize: {
  			// easyQ type scale · Urbanist
  			display: ['5rem', { lineHeight: '1', fontWeight: '500' }],
  			h1: ['3rem', { lineHeight: '1.1', fontWeight: '400' }],
  			h2: ['2rem', { lineHeight: '1.15', fontWeight: '500' }],
  			h3: ['1.375rem', { lineHeight: '1.25', fontWeight: '600' }],
  			'body-lg': ['1.125rem', { lineHeight: '1.45' }],
  			body: ['1rem', { lineHeight: '1.45' }],
  			label: ['0.875rem', { lineHeight: '1.4', fontWeight: '600' }],
  			caption: ['0.8125rem', { lineHeight: '1.3' }]
  		},
  		colors: {
  			// Literal brand palette, straight off the design-system board
  			ink: '#0B0D12',
  			graphite: '#1E2026',
  			slate: '#4A4F5A',
  			mist: '#E4E4E4',
  			surface: '#F2F2F2',
  			lime: '#CDF83C',
  			indigo: {
  				DEFAULT: '#3D4BC4',
  				100: '#DADDF7'
  			},
  			success: '#E6F7B8',
  			warning: '#FFF1C7',
  			error: '#FBE1DE',
  			// Supporting greys and tints the marketing export uses
  			lead: '#63676F',
  			'slate-2': '#3A3E46',
  			'on-dark': '#B9BDC7',
  			'bar-off': '#5A5F6B',
  			'bar-rest': '#2A2E37',
  			'indigo-300': '#8F98E3',
  			'indigo-200': '#C3C8F1',
  			'indigo-150': '#D6DAF6',
  			bezel: '#1C1D21',
  			'bezel-edge': '#55575E',
  			background: 'hsl(var(--background))',
  			foreground: 'hsl(var(--foreground))',
  			card: { DEFAULT: 'hsl(var(--card))', foreground: 'hsl(var(--card-foreground))' },
  			popover: { DEFAULT: 'hsl(var(--popover))', foreground: 'hsl(var(--popover-foreground))' },
  			primary: { DEFAULT: 'hsl(var(--primary))', foreground: 'hsl(var(--primary-foreground))' },
  			secondary: { DEFAULT: 'hsl(var(--secondary))', foreground: 'hsl(var(--secondary-foreground))' },
  			muted: { DEFAULT: 'hsl(var(--muted))', foreground: 'hsl(var(--muted-foreground))' },
  			accent: { DEFAULT: 'hsl(var(--accent))', foreground: 'hsl(var(--accent-foreground))' },
  			destructive: { DEFAULT: 'hsl(var(--destructive))', foreground: 'hsl(var(--destructive-foreground))' },
  			border: 'hsl(var(--border))',
  			input: 'hsl(var(--input))',
  			ring: 'hsl(var(--ring))',
  			chart: { '1': 'hsl(var(--chart-1))', '2': 'hsl(var(--chart-2))', '3': 'hsl(var(--chart-3))', '4': 'hsl(var(--chart-4))', '5': 'hsl(var(--chart-5))' },
  			sidebar: {
  				DEFAULT: 'hsl(var(--sidebar-background))',
  				foreground: 'hsl(var(--sidebar-foreground))',
  				primary: 'hsl(var(--sidebar-primary))',
  				'primary-foreground': 'hsl(var(--sidebar-primary-foreground))',
  				accent: 'hsl(var(--sidebar-accent))',
  				'accent-foreground': 'hsl(var(--sidebar-accent-foreground))',
  				border: 'hsl(var(--sidebar-border))',
  				ring: 'hsl(var(--sidebar-ring))'
  			}
  		},
  		borderRadius: {
  			// easyQ radius scale
  			chip: '8px',
  			field: '14px',
  			card: '22px',
  			panel: '28px',
  			bento: '32px',
  			hero: '40px',
  			lg: 'var(--radius)',
  			md: 'calc(var(--radius) - 2px)',
  			sm: 'calc(var(--radius) - 4px)'
  		},
  		spacing: {
  			'11.5': '2.875rem',
  			'30': '7.5rem'
  		},
  		keyframes: {
  			'accordion-down': { from: { height: '0' }, to: { height: 'var(--radix-accordion-content-height)' } },
  			'accordion-up': { from: { height: 'var(--radix-accordion-content-height)' }, to: { height: '0' } },
  			'pulse-dot': {
  				'0%, 100%': { opacity: '1' },
  				'50%': { opacity: '0.35' }
  			}
  		},
  		animation: {
  			'accordion-down': 'accordion-down 0.2s ease-out',
  			'accordion-up': 'accordion-up 0.2s ease-out',
  			'pulse-dot': 'pulse-dot 1.8s ease-in-out infinite'
  		}
  	}
  },
  plugins: [require("tailwindcss-animate")],
};
export default config;
