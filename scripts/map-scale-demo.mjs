import { mapDemo } from "./map-demo.mjs";
import { scaleSurveyArticles, scaleSurveyMap } from "./map-scale-fixture.mjs";

export const mapScaleDemo = {
  ...mapDemo,
  id: "map-scale-demo",
  title: "Hephaestion Map Scale Demo",
  appearance: {
    ...mapDemo.appearance,
    introduction: "A non-canon chart with 120 linked markers for trying the map at a larger scale.",
  },
  articles: scaleSurveyArticles,
  map: scaleSurveyMap,
};
