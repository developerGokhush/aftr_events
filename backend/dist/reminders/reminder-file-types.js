"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.matchesReminderFileType = matchesReminderFileType;
const oleHeader = Buffer.from("d0cf11e0a1b11ae1", "hex");
const officeZipHeader = Buffer.from("504b0304", "hex");
function matchesReminderFileType(type, content) {
    const starts = (value) => content.subarray(0, value.length).equals(value);
    switch (type) {
        case "image/png": return starts(Buffer.from("89504e470d0a1a0a", "hex"));
        case "image/jpeg": return starts(Buffer.from("ffd8ff", "hex"));
        case "image/gif": return /^GIF8[79]a$/.test(content.toString("ascii", 0, 6));
        case "image/webp": return content.toString("ascii", 0, 4) === "RIFF" && content.toString("ascii", 8, 12) === "WEBP";
        case "application/pdf": return starts(Buffer.from("%PDF-"));
        case "application/msword":
        case "application/vnd.ms-excel":
        case "application/vnd.ms-powerpoint": return starts(oleHeader);
        case "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
        case "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":
        case "application/vnd.openxmlformats-officedocument.presentationml.presentation": return starts(officeZipHeader);
        case "text/plain":
        case "text/csv": {
            if (content.includes(0))
                return false;
            try {
                new TextDecoder("utf-8", { fatal: true }).decode(content);
                return true;
            }
            catch {
                return false;
            }
        }
        default: return false;
    }
}
//# sourceMappingURL=reminder-file-types.js.map