// Small raster diagram drawn for this fixture. It depicts no setting geography.
const image = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAANAAAAB6CAMAAAD5/S3OAAAAD1BMVEXk8O/w9vbs4L2gmHTWxJolmOwQAAAEHUlEQVR42u2c61bDIAyAu5L3f2aPR20h5AYE6Gb4pXO4fCXkAsmO14eN43WU491/D6AACqAACqAACqAACqAACqB5QJEPhcoFUAAFUAD9V6BEjgcBETJJ70/c2A4kiCTMTymd1LDOnwd0YRAiiUAnM2zzpwFRT/qSiJ/P8+REe4BokeT5SQK6kTYA8TtBmq/wXEjrgVjJZIHKWXAP9B+W50OYJxfpWx52WoVSz/8hWpsPJUKykoicf00rVoR4qdnRDgIVPIRIWJzbxP+9lVJWCWk6ECVDSZSouEDiQXp3miMPj1DnpDWnVDuChFU4bZGmAglPmiBSpJb+2BA5jADJmiNKW72DMNoYaTZQvhP0rS3+/UYpkZDBTDOBch26PhY9ZJko4+EfQ000CSjfEhkPkoEhwtziypZIk4ASyXMCtTVOKsJRNBPpXVMo1BWM5haL0hyCiCARVtHg1fyASgNM7wTCfln8jW2RfIHw8oCq+WbLLRp1NrgbA0rc8kihQh8PMuGs2g0BsTjkztZpoMnz2mK7oynzSerzMwZqAMYlZIgc8iFe2wR/w6AYNxi7SPIKmSMDi+9jtaqZRCLyAeKUX5ESulEEtRMOIs2hTpu2uY46TPIE6vM3XkS/Pw0DkScHq3AKtQNsuLuA6DOadTh5TIh1rhNoN88dynsAUZn2YpwsancE4iLR+TCCnesAqhdoIQ/2YTAOdFuE9bYN2CB+CAgfHSyjERxSP1ClcLDUCLA8w0AAe2IDhac5H9qzQEziYbh3elmvS7byQMNthHqGsMEi4OPgkm/gkIS4x1mzQILdPrUbPbGOIJHn6usia+CrBTqA0q4cCFp47EAsz2wi3j+kkbNtgWcyEb1dr6KoPqAk8sw1DlB9QlHh1QVE35asIQKcJtjL1fQMVbidm0QEVSLnUnhRrVB2BzpzI1F5nE/xUknE3JsCHp7pgjOQVP0FQ9cJ/EUenBSPX3mZQAR9Fz6A7vHLxSafmieQNxF/FVGvGNwmwbN/yJVIuntkV7K5WE7JhwqipDrbvssvaS/5l2j+MtS1VI1EXTinqXKk8UyhrCwviHirDZ08eDPNADpKVy2W8jLFO+gEmfNY1avG2p7BOgUbEelT6rISUHDW1G1LSHngJ/BUXrbWtZWtAiaiO5YFbSeBhLOkEF0k4jeG0TLsaLdpIGq0dLsaosgmJtlBgRXnKS1rSiU24HSa1bXH9ODJFcKYp+LqNtMTgRKdqyOeF9d+5ySPX1MhKgbKG07yY0ImtHKTx7FLst4YKCBw2SMLv09B69lKPenN1u9TUJvqjnfrNFb6Ho83BGJ8TEMzxrN6wdlGIT+zvKO5vcZqaGh6brd+e2/4w4EKrONjgOIbLwIogAIogAJoUT4U3y8XKhdAARRAARRAHwf0BaTCVFipnKLlAAAAAElFTkSuQmCC";

function samplePlace(id, title, summary) {
  return {
    id,
    typeId: "demo-place",
    title,
    summary,
    body: "This sample article demonstrates navigation from a map pin to an article and back.",
    aliases: [],
    links: [],
    values: {},
  };
}

export const mapDemo = {
  schemaVersion: 1,
  id: "map-demo",
  title: "Hephastion Map Demo",
  appearance: {
    introduction: "This example workspace demonstrates the map and its article links using sample data.",
    theme: "paper",
    background: "grain",
  },
  types: [{ id: "demo-place", name: "Place", fields: [] }],
  articles: [
    samplePlace("sample-site-a", "Sample Site A", "The example pin on the west side of the map."),
    samplePlace("sample-site-b", "Sample Site B", "The example pin on the east side of the map."),
  ],
  map: {
    image,
    alt: "Example map with a simple land outline on a square grid",
    pins: [
      { articleId: "sample-site-a", x: 0.35, y: 0.51 },
      { articleId: "sample-site-b", x: 0.66, y: 0.42 },
    ],
  },
};
