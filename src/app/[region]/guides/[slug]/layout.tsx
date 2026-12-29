// The moving blocks' styles, on guide pages only. In a layout and not the page: the tests render the page itself, and Node cannot read CSS.
import "@/styles/story.css";

export default function GuideLayout({ children }: { children: React.ReactNode }) {
  return children;
}
