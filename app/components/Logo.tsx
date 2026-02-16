'use client';

interface LogoProps {
    variant?: 'full' | 'compact';
    size?: 'sm' | 'md' | 'lg';
}

export function Logo({ variant = 'full', size = 'md' }: LogoProps) {
    const sizes = {
        sm: { main: '1.5rem', tagline: '0.5rem', spacing: '0.15rem', letterSpacing: '0.15em' },
        md: { main: '2.5rem', tagline: '0.65rem', spacing: '0.25rem', letterSpacing: '0.2em' },
        lg: { main: '3.5rem', tagline: '0.8rem', spacing: '0.35rem', letterSpacing: '0.25em' },
    };

    const s = sizes[size];

    return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
            <h1
                className="text-gradient-gold"
                style={{
                    fontSize: s.main,
                    fontFamily: '"Playfair Display", serif',
                    letterSpacing: '0.08em',
                    lineHeight: 1,
                    marginBottom: s.spacing,
                    fontWeight: 600,
                }}
            >
                AURA
            </h1>
            {variant === 'full' && (
                <p
                    style={{
                        fontSize: s.tagline,
                        fontFamily: 'var(--font-sans)',
                        letterSpacing: s.letterSpacing,
                        textTransform: 'uppercase',
                        color: 'var(--text-secondary)',
                        fontWeight: 400,
                        margin: 0,
                    }}
                >
                    JEWELLERY BUSINESS OS
                </p>
            )}
        </div>
    );
}
