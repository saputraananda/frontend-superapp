// Warna per unit bisnis: waschen (maroon, default) · ikm (navy) · cleanox (hijau tua kalem)
const HERO_TONES = {
  waschen: { grad: "#420a2c, #5f1340, #340722", cls: "border-[#5f1340]/40 shadow-[#5f1340]/20" },
  ikm: { grad: "#0a1a33, #16325c, #08142a", cls: "border-[#16325c]/40 shadow-[#16325c]/20" },
  cleanox: { grad: "#10302a, #1f4d40, #0b231e", cls: "border-[#1f4d40]/40 shadow-[#1f4d40]/20" },
};
const heroStyle = (grad) => ({
  backgroundImage: `
    radial-gradient(rgba(255, 255, 255, 0.08) 1.5px, transparent 1.5px),
    radial-gradient(rgba(255, 255, 255, 0.04) 1.5px, transparent 1.5px),
    linear-gradient(to right, ${grad})
  `,
  backgroundSize: "28px 28px, 14px 14px, 100% 100%",
  backgroundPosition: "0 0, 14px 14px, 0 0",
});

/**
 * Hero header berpola dot-grid untuk halaman My Waschen.
 * Default: title kiri + aksi kanan (responsive).
 */
export default function PageHero({ children, className = "", tone = "waschen" }) {
  const t = HERO_TONES[tone] || HERO_TONES.waschen;
  return (
    <section
      className={[
        "border rounded-2xl sm:rounded-3xl",
        t.cls,
        "p-4 sm:p-6 md:p-8 text-white",
        "shadow-xl",
        "relative overflow-hidden",
        "flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 sm:gap-6",
        "group",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      style={heroStyle(t.grad)}
    >
      {children}
    </section>
  );
}
