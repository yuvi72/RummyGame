module.exports = {
  preset: 'react-native',
  moduleNameMapper: {
    // Files under ../shared are transformed by Babel but have no local
    // node_modules; resolve Babel's injected runtime helpers from the client.
    '^@babel/runtime/(.*)$': '<rootDir>/node_modules/@babel/runtime/$1',
  },
};
