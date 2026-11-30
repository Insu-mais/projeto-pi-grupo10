USE insumais;
-- Somente contas fictícias de demonstração.
UPDATE usuario SET senha = 'scrypt:68a10c5f4f9f7efcd91eeb83bc74f8b3:e6b97aa8d00932c67fd08d295a2275d5f9cae8399a9233b384d43d42e51af0c015986ebaceabf515474871c40b1c7d82269700b8f866b24cee6a699f47d70def' WHERE email = 'contato@raizen.com' AND senha LIKE '$2b$10$EXEMPLO%';
UPDATE usuario SET senha = 'scrypt:1e57cc61fe0b99703eb8449d2bbfdeb6:1ae36fa33259e2cea2ee0f6caa75a14d071f76f76bf57ae4250a5d0eac1d4b2b70ce839c33349996e84bdd437687012659cbb65e3e0c2d15ba289fddf17eb7bb' WHERE email = 'contato@santaclara.com.br' AND senha LIKE '$2b$10$EXEMPLO%';
