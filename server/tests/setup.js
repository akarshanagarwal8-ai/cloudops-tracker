afterAll(() => {
  if (globalThis.__cloudopsTestOriginalCwd) {
    process.chdir(globalThis.__cloudopsTestOriginalCwd);
  }
});
