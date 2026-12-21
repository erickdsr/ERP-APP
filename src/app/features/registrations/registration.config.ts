import {
  managementRoles,
  roleOptions,
  salesRoles,
  stockWriteRoles,
  supplyRoles,
} from '../../core/auth/permissions';
import { RegistrationConfig, RegistrationField } from './registration.models';

const statusField: RegistrationField = {
  key: 'status',
  label: 'Situação',
  required: true,
  defaultValue: true,
  options: [
    { value: true, label: 'Ativo' },
    { value: false, label: 'Inativo' },
  ],
};

const states = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'
  .split(' ')
  .map((value) => ({ value, label: value }));

function addressFields(required: boolean): RegistrationField[] {
  return [
    {
      key: 'zipCode',
      label: 'CEP',
      required,
      max: 9,
      digits: true,
      pattern: /^\d{8}$/,
      patternMessage: 'Informe 8 dígitos.',
    },
    { key: 'street', label: 'Rua', required, max: 150 },
    { key: 'number', label: 'Número', required, max: 20 },
    { key: 'complement', label: 'Complemento', max: 120 },
    { key: 'district', label: 'Bairro', required, max: 100 },
    { key: 'city', label: 'Cidade', required, max: 100 },
    { key: 'state', label: 'UF', required, options: states },
    { key: 'address', label: 'Endereço completo (legado)', max: 255 },
  ];
}

export const registrations: Readonly<Record<string, RegistrationConfig>> = {
  produtos: {
    endpoint: 'products',
    title: 'Produtos',
    statusFilterLabel: 'Situação dos produtos',
    newLabel: 'Novo produto',
    createRoles: managementRoles,
    writeRoles: stockWriteRoles,
    paginated: true,
    columns: [
      { key: 'name', label: 'Produto' },
      { key: 'partNumber', label: 'Nº do produto' },
      { key: 'brand', label: 'Marca' },
      { key: 'categoryName', label: 'Categoria' },
      { key: 'supplierName', label: 'Fornecedor' },
      { key: 'costPrice', label: 'Custo', format: 'money' },
      { key: 'salePrice', label: 'Venda', format: 'money' },
    ],
    groups: [
      {
        label: 'Identificação',
        fields: [
          { key: 'name', label: 'Nome', required: true, max: 150 },
          { key: 'partNumber', label: 'Número do produto', required: true, max: 50 },
          { key: 'brand', label: 'Marca', required: true, max: 80 },
          {
            key: 'barCode',
            label: 'Código de barras',
            max: 14,
            pattern: /^\d{1,14}$/,
            patternMessage: 'Informe até 14 dígitos.',
          },
          {
            key: 'unit',
            label: 'Unidade',
            required: true,
            options: [
              { value: 'UN', label: 'Unidade' },
              { value: 'CX', label: 'Caixa' },
              { value: 'KT', label: 'Kit' },
            ],
          },
          statusField,
          { key: 'description', label: 'Descrição', type: 'textarea', max: 255 },
        ],
      },
      {
        label: 'Classificação e preços',
        fields: [
          {
            key: 'categoryId',
            label: 'Categoria',
            required: true,
            optionSource: 'categories',
            relationName: 'categoryName',
          },
          {
            key: 'supplierId',
            label: 'Fornecedor',
            required: true,
            optionSource: 'suppliers',
            relationName: 'supplierName',
          },
          { key: 'costPrice', label: 'Preço de custo', type: 'money', required: 'create' },
          { key: 'salePrice', label: 'Preço de venda', type: 'money', required: true },
        ],
      },
    ],
  },
  clientes: {
    endpoint: 'clients',
    paginated: true,
    title: 'Clientes',
    statusFilterLabel: 'Situação dos clientes',
    newLabel: 'Novo cliente',
    writeRoles: salesRoles,
    columns: [
      { key: 'name', label: 'Nome' },
      { key: 'cpfCnpj', label: 'CPF/CNPJ' },
      { key: 'phone', label: 'Telefone' },
      { key: 'city', label: 'Cidade' },
      { key: 'state', label: 'UF' },
    ],
    groups: [
      {
        label: 'Identificação',
        fields: [
          { key: 'name', label: 'Nome', required: true, max: 150 },
          {
            key: 'clientType',
            label: 'Tipo de pessoa',
            required: true,
            options: [
              { value: 'PF', label: 'Pessoa física' },
              { value: 'PJ', label: 'Pessoa jurídica' },
            ],
          },
          {
            key: 'cpfCnpj',
            label: 'CPF/CNPJ',
            required: true,
            max: 18,
            digits: true,
            pattern: /^(\d{11}|\d{14})$/,
            patternMessage: 'Informe 11 ou 14 dígitos.',
          },
          statusField,
        ],
      },
      {
        label: 'Contato',
        fields: [
          { key: 'phone', label: 'Telefone', type: 'tel', required: true, max: 20, digits: true },
          {
            key: 'secondaryPhone',
            label: 'Telefone secundário',
            type: 'tel',
            max: 20,
            digits: true,
          },
          { key: 'email', label: 'E-mail', type: 'email', max: 254 },
        ],
      },
      { label: 'Endereço', fields: addressFields(false) },
      {
        label: 'Observações',
        fields: [{ key: 'notes', label: 'Observações', type: 'textarea', max: 1000 }],
      },
    ],
  },
  funcionarios: {
    endpoint: 'employees',
    paginated: true,
    title: 'Funcionários',
    statusFilterLabel: 'Situação dos funcionários',
    newLabel: 'Novo funcionário',
    writeRoles: managementRoles,
    columns: [
      { key: 'name', label: 'Nome' },
      { key: 'email', label: 'E-mail' },
      { key: 'roleName', label: 'Perfil', format: 'role' },
      { key: 'phone', label: 'Telefone' },
    ],
    groups: [
      {
        label: 'Dados pessoais',
        fields: [
          { key: 'name', label: 'Nome', required: true, max: 150 },
          {
            key: 'cpf',
            label: 'CPF',
            required: true,
            digits: true,
            max: 14,
            pattern: /^\d{11}$/,
            patternMessage: 'Informe 11 dígitos.',
          },
          { key: 'phone', label: 'Telefone', type: 'tel', max: 20 },
        ],
      },
      {
        label: 'Acesso',
        fields: [
          { key: 'email', label: 'E-mail', required: true, type: 'email', max: 254 },
          { key: 'roleName', label: 'Perfil', required: true, options: roleOptions },
          statusField,
          {
            key: 'password',
            label: 'Senha',
            type: 'password',
            required: 'create',
            min: 6,
            max: 100,
          },
        ],
      },
    ],
  },
  fornecedores: {
    endpoint: 'suppliers',
    paginated: true,
    title: 'Fornecedores',
    statusFilterLabel: 'Situação dos fornecedores',
    newLabel: 'Novo fornecedor',
    writeRoles: supplyRoles,
    columns: [
      { key: 'name', label: 'Nome' },
      { key: 'cnpj', label: 'CNPJ' },
      { key: 'contactName', label: 'Contato' },
      { key: 'phone', label: 'Telefone' },
      { key: 'city', label: 'Cidade' },
    ],
    groups: [
      {
        label: 'Identificação',
        fields: [
          { key: 'name', label: 'Nome de exibição', required: true, max: 150 },
          { key: 'legalName', label: 'Razão social', required: true, max: 180 },
          { key: 'tradeName', label: 'Nome fantasia', required: true, max: 150 },
          {
            key: 'cnpj',
            label: 'CNPJ',
            required: true,
            max: 18,
            digits: true,
            pattern: /^\d{14}$/,
            patternMessage: 'Informe 14 dígitos.',
          },
          { key: 'stateRegistration', label: 'Inscrição estadual', max: 30 },
          statusField,
        ],
      },
      {
        label: 'Contato',
        fields: [
          { key: 'contactName', label: 'Responsável comercial', required: true, max: 120 },
          { key: 'email', label: 'E-mail', type: 'email', required: true, max: 254 },
          {
            key: 'phone',
            label: 'Telefone com DDD',
            type: 'tel',
            required: true,
            max: 20,
            digits: true,
            pattern: /^\d{10,11}$/,
            patternMessage: 'Informe 10 ou 11 dígitos com DDD.',
          },
        ],
      },
      { label: 'Endereço', fields: addressFields(true) },
    ],
  },
  categorias: {
    endpoint: 'categories',
    title: 'Categorias',
    statusFilterLabel: 'Situação das categorias',
    newLabel: 'Nova categoria',
    writeRoles: managementRoles,
    columns: [
      { key: 'name', label: 'Nome' },
      { key: 'description', label: 'Descrição' },
    ],
    groups: [
      {
        label: 'Identificação',
        fields: [
          { key: 'name', label: 'Nome', required: true, max: 100 },
          statusField,
          { key: 'description', label: 'Descrição', type: 'textarea', max: 255 },
        ],
      },
    ],
  },
};
