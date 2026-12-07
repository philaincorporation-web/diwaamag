import { describe, expect, it, vi } from "vitest";
import type { TiptapDoc } from "@/lib/content";

const findMany = vi.fn();
vi.mock("@/lib/db", () => ({ prisma: { media: { findMany: (...a: unknown[]) => findMany(...a) } } }));

const { avecDimensions } = await import("@/lib/dimensions-images");

const doc: TiptapDoc = {
  type: "doc",
  content: [
    { type: "paragraph", content: [{ type: "text", text: "a" }] },
    { type: "image", attrs: { src: "/uploads/portrait.jpg", alt: "p" } },
    { type: "section", content: [{ type: "image", attrs: { src: "https://res.cloudinary.com/x/inconnue.jpg" } }] },
    { type: "image", attrs: { src: "/uploads/deja.jpg", largeur: 10, hauteur: 20 } },
  ],
};

describe("dimensions des images", () => {
  it("ajoute les dimensions connues de la médiathèque sans toucher aux autres", async () => {
    findMany.mockResolvedValueOnce([{ url: "/uploads/portrait.jpg", largeur: 800, hauteur: 1200 }]);
    const res = await avecDimensions(doc);
    expect(findMany).toHaveBeenCalledOnce();
    // Les images qui ont déjà leurs dimensions ne sont pas recherchées.
    expect(findMany.mock.calls[0][0].where.url.in).toEqual(["/uploads/portrait.jpg", "https://res.cloudinary.com/x/inconnue.jpg"]);
    expect(res.content[1].attrs).toMatchObject({ largeur: 800, hauteur: 1200, alt: "p" });
    expect(res.content[2].content?.[0].attrs).not.toHaveProperty("largeur");
    expect(res.content[3].attrs).toMatchObject({ largeur: 10, hauteur: 20 });
    // Le document d'origine n'est pas modifié.
    expect(doc.content[1].attrs).not.toHaveProperty("largeur");
  });
  it("ne consulte pas la base sans image", async () => {
    findMany.mockClear();
    await avecDimensions({ type: "doc", content: [{ type: "paragraph" }] });
    expect(findMany).not.toHaveBeenCalled();
  });
});
