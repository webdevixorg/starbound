ssh -i C:/Users/infow/.ssh/id_ed25519 -p 22 webdevix@145.223.21.26 "sudo -u postgres psql -d starbound -c 'SELECT file_path FROM media_media LIMIT 5;'"
