'use client';

interface LogoProps {
    variant?: 'full' | 'compact';
    size?: 'sm' | 'md' | 'lg';
}

export function Logo({ variant = 'full', size = 'md' }: LogoProps) {
    const height = size === 'sm' ? 40 : size === 'md' ? 80 : 120;

    return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            {/* The Logo Image */}
            <img
                src="/assets/logo_silver.png"
                alt="AURA Jewellery"
                style={{
                    height: `${height}px`,
                    width: 'auto',
                    objectFit: 'contain',
                    filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.3))'
                }}
            />
        </div>
    );
}
