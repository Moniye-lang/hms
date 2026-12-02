import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

describe('Pinterest Reference Design Review Deliverable Verification', () => {
  const rootDir = path.resolve(__dirname, '..');
  const canonicalDocPath = path.join(rootDir, 'docs', 'PINTEREST_DESIGN_REVIEW.md');
  const mirrorDocPath = path.join(rootDir, 'PINTEREST_DESIGN_REVIEW.md');

  it('canonical docs/PINTEREST_DESIGN_REVIEW.md exists and is readable', () => {
    expect(fs.existsSync(canonicalDocPath)).toBe(true);
    const content = fs.readFileSync(canonicalDocPath, 'utf-8');
    expect(content.length).toBeGreaterThan(1000);
  });

  it('root mirror PINTEREST_DESIGN_REVIEW.md exists and is synchronized with canonical document', () => {
    expect(fs.existsSync(mirrorDocPath)).toBe(true);
    const canonicalContent = fs.readFileSync(canonicalDocPath, 'utf-8');
    const mirrorContent = fs.readFileSync(mirrorDocPath, 'utf-8');

    // Both files must be synchronized
    expect(mirrorContent.trim()).toBe(canonicalContent.trim());
  });

  it('cites the authoritative Pinterest reference URL', () => {
    const content = fs.readFileSync(canonicalDocPath, 'utf-8');
    expect(content).toContain('https://www.pinterest.com/pin/998673286145419720/');
  });

  it('contains all required major analytical sections', () => {
    const content = fs.readFileSync(canonicalDocPath, 'utf-8');

    // Requirement 1: Design and Content Review
    expect(content).toMatch(/R1\.\s*Design\s*and\s*Content\s*Review/i);

    // Requirement 2: Application Comparison
    expect(content).toMatch(/R2\.\s*Application\s*Comparison/i);

    // Actionable Recommendations
    expect(content).toMatch(/Actionable\s*Recommendations/i);
  });

  it('documents visual design, UI elements, structure, content strategy, and animations', () => {
    const content = fs.readFileSync(canonicalDocPath, 'utf-8');

    // Subsections in R1
    expect(content).toMatch(/Visual\s*Design/i);
    expect(content).toMatch(/UI\s*Elements/i);
    expect(content).toMatch(/Structural\s*Layout/i);
    expect(content).toMatch(/Content\s*Strategy/i);
    expect(content).toMatch(/User\s*Interaction.*Animation/i);
  });

  it('documents all core luxury color tokens with hex codes', () => {
    const content = fs.readFileSync(canonicalDocPath, 'utf-8');

    // Obsidian / Charcoal foundation
    expect(content).toContain('#0A0A0A');
    expect(content).toContain('#18181B');

    // Midnight Royal Navy accent
    expect(content).toContain('#0F172A');

    // Metallic Champagne Gold accents
    expect(content).toContain('#D4AF37');
    expect(content).toContain('#DFB76C');

    // Carrara Alabaster Ivory surface
    expect(content).toContain('#FDFBF7');
  });

  it('compares key application systems including brand, hero, rooms, dining, guest, and staff', () => {
    const content = fs.readFileSync(canonicalDocPath, 'utf-8');

    expect(content).toContain('public/logo.png');
    expect(content).toContain('hero-hotel.jpg');
    expect(content).toContain('The Seed');
    expect(content).toContain('AccessCodeWidget');
    expect(content).toContain('KDSKanban');
  });

  it('provides concrete actionable recommendations with component paths and implementation blueprints', () => {
    const content = fs.readFileSync(canonicalDocPath, 'utf-8');

    expect(content).toContain('tailwind.config.ts');
    expect(content).toContain('globals.css');
    expect(content).toContain('src/app/page.tsx');
    expect(content).toContain('Recommendation 1');
    expect(content).toContain('Recommendation 2');
    expect(content).toContain('Recommendation 3');
    expect(content).toContain('Recommendation 4');
    expect(content).toContain('Recommendation 5');
  });
});
