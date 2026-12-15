/** Translate SVG text nodes only; preserve every wire, coordinate, ID and numeric value. */
export function localizeSvg(svg: string, translate: (text: string) => string): string {
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  if (doc.querySelector("parsererror")) return svg;
  for (const element of doc.querySelectorAll("text, title, desc")) {
    const walker = doc.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      node.textContent = translate(node.textContent ?? "");
    }
  }
  return new XMLSerializer().serializeToString(doc.documentElement);
}
