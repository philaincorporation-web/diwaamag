import { describe, expect, it } from "vitest";
import { publicIdDepuisUrl, sourceAutorisee, urlTravail } from "@/lib/image-studio/adresses";

describe("adresses retouchables", () => {
  it("accepte les fichiers du site et Cloudinary en HTTPS", () => {
    expect(sourceAutorisee("/images/mag/photo.jpg")).toBe(true);
    expect(sourceAutorisee("/uploads/1-a.webp")).toBe(true);
    expect(sourceAutorisee("https://res.cloudinary.com/demo/image/upload/v1/diwaa/x.jpg")).toBe(true);
  });
  it("refuse tout autre serveur, protocole ou chemin détourné", () => {
    for (const u of [
      "//exemple.com/x.jpg",
      "/images/../../etc/passwd",
      "http://res.cloudinary.com/demo/image/upload/x.jpg",
      "https://res.cloudinary.com.attaque.net/x.jpg",
      "https://169.254.169.254/latest/meta-data",
      "file:///etc/passwd",
      "javascript:alert(1)",
    ])
      expect(sourceAutorisee(u), u).toBe(false);
  });
  it("réduit l'image de travail Cloudinary, laisse les fichiers locaux", () => {
    expect(urlTravail("https://res.cloudinary.com/d/image/upload/v1/a.jpg")).toBe("https://res.cloudinary.com/d/image/upload/c_limit,w_2000,q_90/v1/a.jpg");
    expect(urlTravail("/uploads/a.jpg")).toBe("/uploads/a.jpg");
  });
  it("déduit l'identifiant de stockage", () => {
    expect(publicIdDepuisUrl("/images/mag/a.jpg")).toBe("local/images/mag/a.jpg");
    expect(publicIdDepuisUrl("https://res.cloudinary.com/d/image/upload/v123/diwaa/photo.jpg")).toBe("diwaa/photo");
  });
});
