const fs = require("fs/promises");
const path = require("path");

class FileStorage {
  constructor(filename, baseDir = `${process.env.HOME}/.openclaw/billions`) {
    this.filePath = path.join(baseDir, filename);
  }

  async ensureDirectory() {
    const dir = path.dirname(this.filePath);
    await fs.mkdir(dir, { recursive: true });
  }

  async readFile() {
    let data;
    try {
      data = await fs.readFile(this.filePath, "utf-8");
    } catch (error) {
      if (error.code === "ENOENT") {
        return [];
      }
      throw new Error(
        `Failed to read storage file ${this.filePath}: ${error.message}`,
      );
    }
    try {
      return JSON.parse(data);
    } catch (error) {
      throw new Error(
        `Corrupted storage file ${this.filePath}: ${error.message}`,
      );
    }
  }

  async writeFile(data) {
    await this.ensureDirectory();
    const json = JSON.stringify(data, null, 2);
    const tempPath = `${this.filePath}.tmp`;
    await fs.writeFile(tempPath, json, "utf-8");
    await fs.rename(tempPath, this.filePath);
  }
}

module.exports = { FileStorage };
