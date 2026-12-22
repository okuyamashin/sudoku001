import { explain } from "../src/explain.js";

onmessage = ({ data }) => postMessage(explain(data.puzzle, { allowTrial: data.allowTrial }));
