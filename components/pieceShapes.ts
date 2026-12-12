// Shape paths for the piece sets. Each string is the SVG body for a 100x100 viewBox.
// The Classic shape lives in Pieces.tsx. These are the other seven shape families.
import type { PieceKind } from "@/lib/engine/types";

export const SHAPE_PATHS: Record<string, Record<PieceKind, string>> = {
  rounded: {
    p: "<circle cx=\"50\" cy=\"30\" r=\"14\"/><path d=\"M36 44c4 4 9 6 14 6s10-2 14-6c-3 9-5 15-4 22 1 6 5 10 8 14H32c3-4 7-8 8-14 1-7-1-13-4-22z\"/><rect x=\"24\" y=\"82\" width=\"52\" height=\"11\" rx=\"5.5\"/>",
    n: "<g transform=\"translate(7 2) scale(2.05)\"><path d=\"M 22,10 C 32.5,11 38.5,18 38,39 L 15,39 C 15,30 25,32.5 23,18\"/><path d=\"M 24,18 C 24.38,20.91 18.45,25.37 16,27 C 13,29 13.18,31.34 11,31 C 9.958,30.06 12.41,27.96 11,28 C 10,28 11.19,29.23 10,30 C 9,30 5.997,31 6,26 C 6,24 12,14 12,14 C 12,14 13.89,12.1 14,10.5 C 13.27,9.506 13.5,8.5 13.5,7.5 C 14.5,6.5 16.5,10 16.5,10 L 18.5,10 C 18.5,10 19.28,8.008 21,7 C 22,7 22,10 22,10 Z\"/><circle cx=\"18.2\" cy=\"14.4\" r=\"1.05\" fill=\"currentColor\" stroke=\"none\"/></g><rect x=\"20\" y=\"81\" width=\"64\" height=\"11\" rx=\"5.5\"/>",
    b: "<circle cx=\"50\" cy=\"16\" r=\"6\"/><path d=\"M50 24c12 10 16 19 12 27-3 6-16 6-24 0-6-5-4-16 12-27z\"/><rect x=\"36\" y=\"53\" width=\"28\" height=\"8\" rx=\"4\"/><path d=\"M40 61h20c5 8 8 14 8 20H32c0-6 3-12 8-20z\"/><rect x=\"24\" y=\"82\" width=\"52\" height=\"11\" rx=\"5.5\"/>",
    r: "<path d=\"M26 22h12v8h8v-8h8v8h8v-8h12v24c0 4-3 6-6 8v18c3 2 6 5 6 9v5H26v-5c0-4 3-7 6-9V54c-3-2-6-4-6-8z\"/><rect x=\"24\" y=\"82\" width=\"52\" height=\"11\" rx=\"5.5\"/>",
    q: "<circle cx=\"24\" cy=\"42\" r=\"6\"/><circle cx=\"37\" cy=\"28\" r=\"6\"/><circle cx=\"50\" cy=\"22\" r=\"6.5\"/><circle cx=\"63\" cy=\"28\" r=\"6\"/><circle cx=\"76\" cy=\"42\" r=\"6\"/><path d=\"M22 44c4-2 6-6 8-10 4 6 8 8 12 8 3 0 5-1 8-4 3 3 5 4 8 4 4 0 8-2 12-8 2 4 4 8 8 10-2 8-4 14-6 18H28c-2-4-4-10-6-18z\"/><path d=\"M32 62h36c-2 8-4 14-4 20H36c0-6-2-12-4-20z\"/><rect x=\"22\" y=\"82\" width=\"56\" height=\"11\" rx=\"5.5\"/>",
    k: "<path d=\"M46 10h8v10h10v8H54v10h-8V28H36v-8h10z\"/><path d=\"M32 46c5-5 11-8 18-8s13 3 18 8c-2 7-4 13-4 18H36c0-5-2-11-4-18z\"/><rect x=\"34\" y=\"64\" width=\"32\" height=\"8\" rx=\"4\"/><path d=\"M32 72h36c4 4 6 8 6 12H26c0-4 2-8 6-12z\"/><rect x=\"22\" y=\"82\" width=\"56\" height=\"11\" rx=\"5.5\"/>",
  },
  sharp: {
    p: "<path d=\"M50 14l10 14-6 4 6 10-4 6 8 12 6 10H30l6-10 8-12-4-6 6-10-6-4z\"/><path d=\"M24 82h52l-4 10H28z\"/>",
    n: "<path d=\"M28 82V58l8-12 4-18 8 4 4-8 8 8 10 4 6 12-4 10-10-2-4 8v18z\"/><circle cx=\"62\" cy=\"40\" r=\"2.2\" fill=\"currentColor\" stroke=\"none\"/><path d=\"M22 82h56l-4 10H26z\"/>",
    b: "<path d=\"M50 10l6 10-4 4 10 10 6 14-8 8h-20l-8-8 6-14 10-10-4-4z\"/><path d=\"M34 56h32l4 8H30z\"/><path d=\"M36 64h28l8 18H28z\"/><path d=\"M24 82h52l-4 10H28z\"/>",
    r: "<path d=\"M24 18l10 8 8-8 8 8 8-8 8 8 10-8v26l-6 6v22l6 8v6H24v-6l6-8V50l-6-6z\"/><path d=\"M24 82h52l-4 10H28z\"/>",
    q: "<path d=\"M20 38l6-16 10 12 8-18 6 10 6-10 8 18 10-12 6 16-8 24H28z\"/><path d=\"M30 62h40l-6 20H36z\"/><path d=\"M24 82h52l-4 10H28z\"/>",
    k: "<path d=\"M46 8h8v10h10v8H54v10h-8V26H36v-8h10z\"/><path d=\"M32 42l18-8 18 8-6 22H38z\"/><path d=\"M36 64h28l2 8H34z\"/><path d=\"M32 72h36l8 10H24z\"/><path d=\"M24 82h52l-4 10H28z\"/>",
  },
  blocky: {
    p: "<rect x=\"38\" y=\"18\" width=\"24\" height=\"24\"/><rect x=\"34\" y=\"42\" width=\"32\" height=\"12\"/><rect x=\"30\" y=\"54\" width=\"40\" height=\"14\"/><rect x=\"26\" y=\"68\" width=\"48\" height=\"8\"/><rect x=\"22\" y=\"76\" width=\"56\" height=\"14\"/>",
    n: "<rect x=\"52\" y=\"8\" width=\"10\" height=\"10\"/><rect x=\"40\" y=\"18\" width=\"22\" height=\"20\"/><rect x=\"52\" y=\"38\" width=\"20\" height=\"10\"/><rect x=\"40\" y=\"48\" width=\"22\" height=\"20\"/><rect x=\"34\" y=\"68\" width=\"30\" height=\"8\"/><rect x=\"22\" y=\"76\" width=\"56\" height=\"14\"/><rect x=\"46\" y=\"26\" width=\"6\" height=\"6\" fill=\"currentColor\" stroke=\"none\"/>",
    b: "<rect x=\"44\" y=\"12\" width=\"12\" height=\"12\"/><rect x=\"38\" y=\"24\" width=\"24\" height=\"12\"/><rect x=\"32\" y=\"36\" width=\"36\" height=\"12\"/><rect x=\"36\" y=\"48\" width=\"28\" height=\"8\"/><rect x=\"30\" y=\"56\" width=\"40\" height=\"10\"/><rect x=\"26\" y=\"66\" width=\"48\" height=\"10\"/><rect x=\"22\" y=\"76\" width=\"56\" height=\"14\"/>",
    r: "<path d=\"M24 18h12v10h8V18h12v10h8V18h12v26H66v8h10v14H66v8h10v10H24V74h10v-8H24V52h10v-8H24z\"/>",
    q: "<rect x=\"18\" y=\"30\" width=\"12\" height=\"12\"/><rect x=\"34\" y=\"20\" width=\"12\" height=\"12\"/><rect x=\"44\" y=\"14\" width=\"12\" height=\"12\"/><rect x=\"54\" y=\"20\" width=\"12\" height=\"12\"/><rect x=\"70\" y=\"30\" width=\"12\" height=\"12\"/><path d=\"M18 42h64v10H18z\"/><path d=\"M24 52h52v10H24z\"/><path d=\"M30 62h40v10H30z\"/><rect x=\"22\" y=\"76\" width=\"56\" height=\"14\"/>",
    k: "<rect x=\"44\" y=\"8\" width=\"12\" height=\"10\"/><rect x=\"36\" y=\"18\" width=\"28\" height=\"10\"/><rect x=\"44\" y=\"28\" width=\"12\" height=\"10\"/><rect x=\"32\" y=\"38\" width=\"36\" height=\"14\"/><rect x=\"36\" y=\"52\" width=\"28\" height=\"8\"/><rect x=\"30\" y=\"60\" width=\"40\" height=\"8\"/><rect x=\"26\" y=\"68\" width=\"48\" height=\"8\"/><rect x=\"22\" y=\"76\" width=\"56\" height=\"14\"/>",
  },
  fantasy: {
    p: "<path d=\"M50 16c5 0 8 4 8 9 0 4-3 7-6 9 6 3 10 8 11 14 1 6 0 12-2 18H39c-2-6-3-12-2-18 1-6 5-11 11-14-3-2-6-5-6-9 0-5 3-9 8-9z\"/><path d=\"M30 68c4-2 8-2 12 0M58 68c4-2 8-2 12 0\" fill=\"none\" stroke-width=\"2\"/><path d=\"M24 80h52l-4 12H28z\"/>",
    n: "<g transform=\"translate(7 2) scale(2.05)\"><path d=\"M 22,10 C 32.5,11 38.5,18 38,39 L 15,39 C 15,30 25,32.5 23,18\"/><path d=\"M 24,18 C 24.38,20.91 18.45,25.37 16,27 C 13,29 13.18,31.34 11,31 C 9.958,30.06 12.41,27.96 11,28 C 10,28 11.19,29.23 10,30 C 9,30 5.997,31 6,26 C 6,24 12,14 12,14 C 12,14 13.89,12.1 14,10.5 C 13.27,9.506 13.5,8.5 13.5,7.5 C 14.5,6.5 16.5,10 16.5,10 L 18.5,10 C 18.5,10 19.28,8.008 21,7 C 22,7 22,10 22,10 Z\"/><circle cx=\"18.2\" cy=\"14.4\" r=\"1.05\" fill=\"currentColor\" stroke=\"none\"/></g><path d=\"M48 18l2-14 4 14z\"/><path d=\"M38 30c-4 6-4 12 0 18\" fill=\"none\" stroke-width=\"2\"/><path d=\"M22 80h56l-4 12H26z\"/>",
    b: "<circle cx=\"50\" cy=\"12\" r=\"4\"/><path d=\"M50 18c10 8 16 16 14 24-1 5-6 8-14 8s-13-3-14-8c-2-8 4-16 14-24z\"/><path d=\"M50 26v16\" fill=\"none\" stroke-width=\"2\"/><path d=\"M34 44c-4 2-6 6-4 10M66 44c4 2 6 6 4 10\" fill=\"none\" stroke-width=\"2\"/><path d=\"M38 50h24l4 7H34z\"/><path d=\"M38 57h24c4 8 6 14 6 20H32c0-6 2-12 6-20z\"/><path d=\"M24 80h52l-4 12H28z\"/>",
    r: "<path d=\"M24 18h12v8h8v-8h12v8h8v-8h12v28c-4 2-6 4-6 8v18c0 4 2 6 6 8v6H24v-6c4-2 6-4 6-8V54c0-4-2-6-6-8z\"/><path d=\"M36 46h28M36 54h28\" fill=\"none\" stroke-width=\"2\" opacity=\"0.6\"/><path d=\"M22 80h56l-4 12H26z\"/>",
    q: "<path d=\"M20 44l4-16 8 10 6-16 6 12 6-16 6 16 6-12 6 16 8-10 4 16-6 22H26z\"/><path d=\"M30 66h40c-2 8-4 12-4 16H34c0-4-2-8-4-16z\"/><path d=\"M22 80h56l-4 12H26z\"/>",
    k: "<path d=\"M46 6h8v10h10v8H54v10h-8V24H36v-8h10z\"/><path d=\"M30 42c6-6 13-8 20-8s14 2 20 8c-4 6-6 12-6 18H36c0-6-2-12-6-18z\"/><path d=\"M36 60h28c2 4 2 8 0 12H36c-2-4-2-8 0-12z\"/><path d=\"M30 72h40l6 10H24z\"/><path d=\"M22 82h56l-4 10H26z\"/>",
  },
  minimal: {
    p: "<circle cx=\"50\" cy=\"30\" r=\"12\"/><path d=\"M38 44h24l6 38H32z\"/><rect x=\"26\" y=\"82\" width=\"48\" height=\"10\" rx=\"2\"/>",
    n: "<path d=\"M30 84c0-14 4-24 12-30l4-12 8 4 4-6 6 8 8 4 4 10-4 8-8-2-4 6v10z\"/><circle cx=\"52\" cy=\"50\" r=\"2\" fill=\"currentColor\" stroke=\"none\"/><rect x=\"24\" y=\"82\" width=\"52\" height=\"10\" rx=\"2\"/>",
    b: "<circle cx=\"50\" cy=\"20\" r=\"7\"/><path d=\"M50 28c10 10 14 20 10 28H40c-4-8 0-18 10-28z\"/><rect x=\"34\" y=\"56\" width=\"32\" height=\"8\"/><path d=\"M38 64h24l6 18H32z\"/><rect x=\"26\" y=\"82\" width=\"48\" height=\"10\" rx=\"2\"/>",
    r: "<path d=\"M30 24h10v8h8v-8h10v8h8v-8h10v56H30z\"/><rect x=\"24\" y=\"80\" width=\"52\" height=\"10\" rx=\"2\"/>",
    q: "<circle cx=\"50\" cy=\"22\" r=\"8\"/><path d=\"M28 44l6-16 10 12 6-18 6 18 10-12 6 16-4 20H32z\"/><path d=\"M34 64h32l4 18H30z\"/><rect x=\"24\" y=\"82\" width=\"52\" height=\"10\" rx=\"2\"/>",
    k: "<path d=\"M46 12h8v10h10v8H54v10h-8V30H36v-8h10z\"/><path d=\"M34 44h32l4 20H30z\"/><path d=\"M32 64h36l6 18H26z\"/><rect x=\"24\" y=\"82\" width=\"52\" height=\"10\" rx=\"2\"/>",
  },
  chunky: {
    p: "<circle cx=\"50\" cy=\"34\" r=\"17\"/><path d=\"M30 50h40l8 32H22z\"/><rect x=\"18\" y=\"80\" width=\"64\" height=\"12\" rx=\"4\"/>",
    n: "<path d=\"M28 82V58l8-12 4-20 10 4 4-8 10 8 10 6 6 14-4 12-12-2-4 8v16z\"/><circle cx=\"62\" cy=\"40\" r=\"2.6\" fill=\"currentColor\" stroke=\"none\"/><rect x=\"18\" y=\"80\" width=\"64\" height=\"12\" rx=\"4\"/>",
    b: "<circle cx=\"50\" cy=\"16\" r=\"7\"/><path d=\"M50 24c14 10 20 20 16 28H34c-4-8 2-18 16-28z\"/><rect x=\"32\" y=\"52\" width=\"36\" height=\"9\" rx=\"4\"/><path d=\"M34 61h32c6 8 10 14 10 20H24c0-6 4-12 10-20z\"/><rect x=\"18\" y=\"80\" width=\"64\" height=\"12\" rx=\"4\"/>",
    r: "<path d=\"M18 22h14v10h10V22h16v10h10V22h14v28c0 4-2 6-6 8v18c4 2 6 4 6 8v8H18v-8c0-4 2-6 6-8V58c-4-2-6-4-6-8z\"/><rect x=\"18\" y=\"80\" width=\"64\" height=\"12\" rx=\"4\"/>",
    q: "<circle cx=\"20\" cy=\"42\" r=\"7\"/><circle cx=\"35\" cy=\"28\" r=\"7\"/><circle cx=\"50\" cy=\"22\" r=\"8\"/><circle cx=\"65\" cy=\"28\" r=\"7\"/><circle cx=\"80\" cy=\"42\" r=\"7\"/><path d=\"M18 44c6-2 10-8 12-14 6 8 12 10 20 10s14-2 20-10c2 6 6 12 12 14-4 10-6 16-8 20H26c-2-4-4-10-8-20z\"/><path d=\"M30 64h40c-2 8-4 14-4 18H34c0-4-2-10-4-18z\"/><rect x=\"18\" y=\"80\" width=\"64\" height=\"12\" rx=\"4\"/>",
    k: "<path d=\"M44 8h12v12h12v10H56v12H44V30H32V20h12z\"/><path d=\"M28 44c6-6 14-8 22-8s16 2 22 8c-4 8-6 14-6 20H34c0-6-2-12-6-20z\"/><path d=\"M32 64h36l6 16H26z\"/><rect x=\"18\" y=\"80\" width=\"64\" height=\"12\" rx=\"4\"/>",
  },
  wire: {
    p: "<circle cx=\"50\" cy=\"30\" r=\"12\"/><path d=\"M38 44c4 4 8 6 12 6s8-2 12-6c-3 9-5 15-4 22 1 6 4 10 7 14H35c3-4 6-8 7-14 1-7-1-13-4-22z\"/><path d=\"M40 60h20\" fill=\"none\"/><rect x=\"24\" y=\"82\" width=\"52\" height=\"10\" rx=\"5\"/>",
    n: "<g transform=\"translate(7 2) scale(2.05)\"><path d=\"M 22,10 C 32.5,11 38.5,18 38,39 L 15,39 C 15,30 25,32.5 23,18\"/><path d=\"M 24,18 C 24.38,20.91 18.45,25.37 16,27 C 13,29 13.18,31.34 11,31 C 9.958,30.06 12.41,27.96 11,28 C 10,28 11.19,29.23 10,30 C 9,30 5.997,31 6,26 C 6,24 12,14 12,14 C 12,14 13.89,12.1 14,10.5 C 13.27,9.506 13.5,8.5 13.5,7.5 C 14.5,6.5 16.5,10 16.5,10 L 18.5,10 C 18.5,10 19.28,8.008 21,7 C 22,7 22,10 22,10 Z\"/><circle cx=\"18.2\" cy=\"14.4\" r=\"1.05\" fill=\"currentColor\" stroke=\"none\"/></g><path d=\"M40 30c-4 6-4 12 0 18\" fill=\"none\"/><rect x=\"19\" y=\"81\" width=\"66\" height=\"10\" rx=\"5\"/>",
    b: "<circle cx=\"50\" cy=\"16\" r=\"6\"/><path d=\"M50 24c12 10 16 19 12 27-3 6-16 6-24 0-6-5-4-16 12-27z\"/><path d=\"M50 30v14M44 37h12\" fill=\"none\"/><rect x=\"36\" y=\"53\" width=\"28\" height=\"8\" rx=\"4\"/><path d=\"M40 61h20c5 8 8 14 8 20H32c0-6 3-12 8-20z\"/><rect x=\"24\" y=\"82\" width=\"52\" height=\"10\" rx=\"5\"/>",
    r: "<path d=\"M26 22h12v8h8v-8h8v8h8v-8h12v24c0 4-3 6-6 8v18c3 2 6 5 6 9v5H26v-5c0-4 3-7 6-9V54c-3-2-6-4-6-8z\"/><path d=\"M36 46h28M36 58h28M36 70h28\" fill=\"none\"/><rect x=\"24\" y=\"82\" width=\"52\" height=\"10\" rx=\"5\"/>",
    q: "<circle cx=\"24\" cy=\"42\" r=\"6\"/><circle cx=\"37\" cy=\"28\" r=\"6\"/><circle cx=\"50\" cy=\"22\" r=\"6.5\"/><circle cx=\"63\" cy=\"28\" r=\"6\"/><circle cx=\"76\" cy=\"42\" r=\"6\"/><path d=\"M22 44c4-2 6-6 8-10 4 6 8 8 12 8 3 0 5-1 8-4 3 3 5 4 8 4 4 0 8-2 12-8 2 4 4 8 8 10-2 8-4 14-6 18H28c-2-4-4-10-6-18z\"/><path d=\"M32 62h36c-2 8-4 14-4 20H36c0-6-2-12-4-20z\"/><path d=\"M38 44v18M50 40v22M62 44v18\" fill=\"none\"/><rect x=\"22\" y=\"82\" width=\"56\" height=\"10\" rx=\"5\"/>",
    k: "<path d=\"M46 10h8v10h10v8H54v10h-8V28H36v-8h10z\"/><path d=\"M32 46c5-5 11-8 18-8s13 3 18 8c-2 7-4 13-4 18H36c0-5-2-11-4-18z\"/><path d=\"M36 56h28\" fill=\"none\"/><rect x=\"34\" y=\"64\" width=\"32\" height=\"8\" rx=\"4\"/><path d=\"M32 72h36c4 4 6 8 6 12H26c0-4 2-8 6-12z\"/><rect x=\"22\" y=\"82\" width=\"56\" height=\"10\" rx=\"5\"/>",
  },
};
