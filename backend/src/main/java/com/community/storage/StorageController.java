package com.community.storage;

import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.Map;

@RestController
@RequestMapping("/api/storage")
public class StorageController {

    private final FileStorageService storageService;

    public StorageController(FileStorageService storageService) {
        this.storageService = storageService;
    }

    @PostMapping("/upload")
    public ResponseEntity<Map<String, String>> upload(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "prefix", defaultValue = "uploads") String prefix) {
        // Known folders only; the key is made by the server (H-01b, SEC-16). There is no delete
        // or presigned-URL endpoint: neither had a caller, and delete had no owner check (SEC-11).
        String objectName = storageService.uploadFile(StoredMedia.requirePrefix(prefix), file);
        return ResponseEntity.ok(Map.of(
                "objectName", objectName,
                "url", StoredMedia.downloadUrl(objectName)
        ));
    }

    @GetMapping("/download/{*objectName}")
    public ResponseEntity<byte[]> download(@PathVariable String objectName) {
        if (objectName.startsWith("/")) {
            objectName = objectName.substring(1);
        }
        byte[] data = storageService.getFile(objectName);
        return ResponseEntity.ok()
                .contentType(getMediaTypeForFileName(objectName))
                .body(data);
    }

    private MediaType getMediaTypeForFileName(String fileName) {
        String lc = fileName.toLowerCase();
        if (lc.endsWith(".jpg") || lc.endsWith(".jpeg")) {
            return MediaType.IMAGE_JPEG;
        } else if (lc.endsWith(".png")) {
            return MediaType.IMAGE_PNG;
        } else if (lc.endsWith(".gif")) {
            return MediaType.IMAGE_GIF;
        } else if (lc.endsWith(".webp")) {
            return MediaType.parseMediaType("image/webp");
        } else if (lc.endsWith(".mp4")) {
            return MediaType.parseMediaType("video/mp4");
        } else if (lc.endsWith(".webm")) {
            return MediaType.parseMediaType("video/webm");
        }
        return MediaType.APPLICATION_OCTET_STREAM;
    }


}
