import { describe, expect, it } from "vitest";
import {
  buildCloudinaryUrl,
  createCloudinaryLoader,
  resolveLocalImagePath,
} from "@/lib/images/cloudinary";

describe("Cloudinary image loader and local fallback", () => {
  it("builds optimized Cloudinary URLs when cloudName is set", () => {
    const url = buildCloudinaryUrl("reviewers/jane-doe", {
      cloudName: "my-peptide-cloud",
      width: 640,
      quality: 80,
    });
    expect(url).toBe(
      "https://res.cloudinary.com/my-peptide-cloud/image/upload/f_auto,q_80,w_640,c_limit/reviewers/jane-doe",
    );

    const loader = createCloudinaryLoader("my-peptide-cloud");
    expect(loader({ src: "diagrams/vial.png", width: 800 })).toBe(
      "https://res.cloudinary.com/my-peptide-cloud/image/upload/f_auto,q_auto,w_800,c_limit/diagrams/vial.png",
    );
  });

  it("falls back cleanly to local public/ paths when Cloudinary env var is blank", () => {
    const loader = createCloudinaryLoader("");
    expect(loader({ src: "reconstitution-steps.svg", width: 720 })).toBe(
      "/images/reconstitution-steps.svg",
    );
    expect(loader({ src: "/images/custom.svg", width: 720 })).toBe(
      "/images/custom.svg",
    );
    expect(resolveLocalImagePath("diagram.png")).toBe("/images/diagram.png");
  });
});
