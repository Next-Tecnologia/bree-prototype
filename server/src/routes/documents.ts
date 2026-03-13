import { Router, Request, Response } from 'express';
import path from 'path';
import fs from 'fs';

const router: Router = Router();

/**
 * GET /api/documents/view
 * Visualiza um documento PDF a partir do caminho do arquivo no servidor
 * Query param: path (caminho absoluto do arquivo)
 */
router.get('/view', (req: Request, res: Response) => {
  try {
    const filePath = req.query.path as string;

    if (!filePath) {
      return res.status(400).send('Caminho do arquivo não informado');
    }

    // Decodificar o caminho se estiver codificado
    const decodedPath = decodeURIComponent(filePath);
    
    // Normalizar o caminho (corrige barras misturadas / e \)
    const normalizedPath = path.normalize(decodedPath);
    
    console.log(`📄 Tentando abrir arquivo: "${normalizedPath}" (Original: "${decodedPath}")`);

    // Verificar se o arquivo existe
    if (!fs.existsSync(normalizedPath)) {
      console.error(`❌ Arquivo não encontrado: ${normalizedPath}`);
      return res.status(404).send(`Arquivo não encontrado: ${normalizedPath}`);
    }

    // Detectar mime-type baseado na extensão
    const ext = path.extname(normalizedPath).toLowerCase();
    let contentType = 'application/octet-stream';
    
    switch (ext) {
      case '.pdf': contentType = 'application/pdf'; break;
      case '.mp4': contentType = 'video/mp4'; break;
      case '.webm': contentType = 'video/webm'; break;
      case '.jpg': 
      case '.jpeg': contentType = 'image/jpeg'; break;
      case '.png': contentType = 'image/png'; break;
    }

    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', 'inline'); // inline para visualizar no browser

    // Criar stream de leitura
    const fileStream = fs.createReadStream(normalizedPath);
    
    // Pipe para a resposta
    fileStream.pipe(res);
    
    // Tratar erros no stream
    fileStream.on('error', (err) => {
      console.error('Erro ao ler arquivo:', err);
      if (!res.headersSent) {
        res.status(500).send('Erro ao ler arquivo');
      }
    });

  } catch (error) {
    console.error('Erro na rota de documentos:', error);
    if (!res.headersSent) {
        res.status(500).send('Erro interno');
    }
  }
});

export default router;
