import { generate } from "../src/generate.js";

onmessage = ({ data }) => postMessage(generate(data));
